import pdfParse from "pdf-parse/lib/pdf-parse.js";
import { normalizeItineraryTemplateBody } from "./destinations.js";
import { getItineraryLibrary } from "./itineraryLibrary.js";
import { inferTimeSlotFromLabel, normalizeTimeSlot } from "./itineraryMeta.js";
import { openRouterChatJson, openRouterConfigured } from "./llm/openrouter.js";
import { extractPdfAnchors, reconcileImportedTemplate } from "./itineraryPdfAnchors.js";
import { buildCatalogSuggestions } from "./itineraryPdfCatalog.js";
import { normalizeImportedTemplateLists } from "./tripListBullets.js";

/** Keep prompts small — large PDFs + big JSON blow past serverless limits. */
const MAX_PDF_CHARS = 18_000;
const MAX_LIBRARY_HINTS = 50;

function compactLibraryForPrompt(destinationSlug) {
  const lib = getItineraryLibrary();
  const items = Array.isArray(lib?.items) ? lib.items : [];
  const dest = String(destinationSlug ?? "").trim().toLowerCase();
  const filtered = dest
    ? items.filter((item) => {
        const d = String(item?.destinationSlug ?? "").trim().toLowerCase();
        return !d || d === dest;
      })
    : items;
  return filtered.slice(0, MAX_LIBRARY_HINTS).map((item) => ({
    id: item.id,
    type: item.type,
    name: item.name,
    propertySlug: item.propertySlug,
    inclusion: item.inclusion,
    mealType: item.mealType,
  }));
}

function buildSystemPrompt() {
  return `You are Ternigo's itinerary data extractor for the admin itinerary builder (v2).

Input: plain text extracted from a supplier PDF (day plan, inclusions, hotels, activities).

Output: ONE JSON object matching this schema exactly (no markdown, no commentary):

{
  "days": [
    {
      "title": string (required, short day headline),
      "summary": string (1-2 sentences),
      "segmentId": string (must match a segment id when segments are used),
      "activities": [
        {
          "time": string (e.g. "Morning", "Afternoon", "Evening", "Full day"),
          "timeSlot": optional enum: morning | noon | evening | full_day | morning_to_noon | noon_to_evening | morning_to_evening,
          "title": string (required unless leisure is true),
          "description": string optional,
          "inclusion": "included" | "optional",
          "itemType": optional enum: hotel | activity | restaurant | transport | place,
          "mealType": optional enum: breakfast | lunch | dinner | snack | other,
          "price": number optional (INR, for optional add-ons),
          "propertySlug": string optional (when hotel matches library),
          "leisure": boolean optional (empty leisure block),
          "stayTier": string optional,
          "mealPlan": string optional
        }
      ]
    }
  ],
  "segments": [
    { "id": string (stable slug-like id, e.g. "bali-ubud"), "locationName": string, "nights": number }
  ],
  "route": [
    {
      "label": string,
      "transportToNext": optional ferry | flight | car | train | boat,
      "transportLabel": string optional
    }
  ],
  "tripIncludes": string (bullet-style prose, optional),
  "tripExcludes": string (optional),
  "tripNotes": string (optional — booking/cancel/child policy; NOT the full hotel matrix),
  "catalog": {
    "title": string optional (marketing title from PDF cover),
    "durationNights": number optional,
    "durationDays": number optional,
    "packagePrice": number optional (INR only when stated; omit USD unless you know FX),
    "packagePriceBasis": optional enum single | couple | group,
    "highlights": string optional (short comma or · separated),
    "region": string optional
  }
}

Rules:
- Preserve day order and day count from the PDF when possible.
- One calendar day = one entry in days[] (merge sub-bullets into activities).
- For each overnight location, create a segment and set segmentId on days in that region.
- Default inclusion to "included"; use "optional" only when PDF marks add-on / supplement / extra cost.
- For hotels/stays use itemType "hotel" and put property name in title; add check-in style activities.
- Use realistic time labels; set timeSlot when obvious.
- Do NOT invent image URLs or prices unless stated in the PDF.
- If LIBRARY_HINTS is provided, prefer matching hotel/activity names to library ids via propertySlug (hotels) — never invent slugs.
- tripIncludes / tripExcludes: consolidate package inclusions & exclusions from the PDF when present — one item per bullet, as newline-separated lines starting with "- " (we convert to HTML bullets server-side).
- CRITICAL: Items under "rates do not include", "exclusions", or "trip exclude" must ONLY appear in tripExcludes, NEVER in tripIncludes. Typical excludes: international & domestic airfares, tips, personal expenses, optional museum/games.
- CRITICAL: Items under "rates include" / "inclusions" must ONLY appear in tripIncludes. Never flip include ↔ exclude.
- When PDF has a DAY BRIEF table with meal codes (B, Br, L, D), copy them into each day's summary (e.g. "Meals: B,L,D") and set mealType on meal activities when obvious.
- Tag tour mode in descriptions when the PDF says SIC, PVT, or Shuttle bus (e.g. "Ba Na Hills excursion (SIC)").
- Include practical logistics in activity descriptions: "driver only (no guide)", pickup addresses, optional shooting range at extra cost, lunch at own expense.
- Capture day-specific "Trip includes/excludes" mini-lists as activities or bullets in tripIncludes/tripExcludes — do not drop them.
- route[] must reflect international origin/return when the PDF says "Ex <city>" or names an airline on the cover — first and last stops may be the origin city with flight transport.
- Do NOT put the HOTEL IN USE table into days[]; supplier anchoring will append hotels to notes later. You may mention representative hotel names only when tied to a check-in activity.
- tripNotes: child fare rules, deposit/cancellation, passport/PAN deadlines, fixed departure dates — concise bullet lines with "- ".
- Keep activity descriptions under 160 characters; omit image URLs.
- Prefer completeness of facts over florid prose — finish valid JSON within token limits.
- When PDF_ANCHORS is provided, align segments/nights and lists with those facts; do not contradict them.
- Fill catalog{} from the PDF cover: nights/days, starting price (INR/Rs/₹), price basis (per person vs per couple / 2 pax), departure or series title, destination region name.
- Put optional or add-on activity prices (shooting range, supplements) in activity.price as INR integers when explicitly stated.`;
}

function compressPdfText(text) {
  return String(text ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .trim();
}

function enrichBeforeNormalize(raw) {
  const body = raw && typeof raw === "object" ? { ...raw } : {};
  const days = Array.isArray(body.days) ? body.days : [];

  body.days = days.map((day) => {
    const activities = Array.isArray(day?.activities) ? day.activities : [];
    return {
      ...day,
      activities: activities.map((act) => {
        const time = String(act?.time ?? "").trim() || "Morning";
        const timeSlot = normalizeTimeSlot(act?.timeSlot) ?? inferTimeSlotFromLabel(time);
        const itemType = act?.itemType;
        const out = { ...act, time };
        if (timeSlot) out.timeSlot = timeSlot;
        if (itemType === "hotel" || /check-?in|check in|hotel|resort|stay/i.test(String(act?.title ?? ""))) {
          if (!out.itemType && /hotel|resort|stay|villa|check/i.test(String(act?.title ?? ""))) {
            out.itemType = "hotel";
          }
        }
        return out;
      }),
    };
  });

  return body;
}

export async function extractTextFromPdfBuffer(buffer) {
  const data = await pdfParse(buffer);
  const text = compressPdfText(data?.text ?? "");
  if (!text || text.length < 40) {
    return {
      error: "Could not read enough text from this PDF. Try a text-based PDF (not a scan).",
      status: 422,
    };
  }
  return { text: text.slice(0, MAX_PDF_CHARS), pageCount: data.numpages ?? 0 };
}

function buildImportUserPayload({ text, destinationSlug, contextNotes, packageTitle, libraryHints, pdfAnchors }) {
  return {
    destinationSlug: destinationSlug || null,
    packageTitle: packageTitle || null,
    operatorNotes: contextNotes || null,
    LIBRARY_HINTS: libraryHints.length ? libraryHints : undefined,
    PDF_ANCHORS: pdfAnchors,
    pdfText: text,
  };
}

function importModelId() {
  return String(
    process.env.ITINERARY_IMPORT_MODEL ?? process.env.OPENROUTER_MODEL ?? "z-ai/glm-5.3-flash",
  ).trim();
}

function mapNoDaysError(normalized) {
  if (normalized.error === "At least one itinerary day is required.") {
    return {
      error:
        "Could not find a day-by-day plan in this PDF. Use a text-based supplier PDF (not a brochure image), or paste the day plan in Notes for AI.",
      status: 422,
    };
  }
  return { error: normalized.error, status: normalized.status ?? 400 };
}

function finalizeImportFromLlm({
  llm,
  text,
  pdfAnchors,
  packageTitle,
  destinationSlug,
  importModel,
}) {
  const llmCatalog =
    llm.data?.catalog && typeof llm.data.catalog === "object" ? llm.data.catalog : {};
  const { catalog: _drop, ...itineraryRaw } =
    llm.data && typeof llm.data === "object" ? llm.data : {};

  const enriched = enrichBeforeNormalize(normalizeImportedTemplateLists(itineraryRaw));
  const reconciled = reconcileImportedTemplate(enriched, text, pdfAnchors);
  const normalized = normalizeItineraryTemplateBody(reconciled);
  if (normalized.error) {
    return mapNoDaysError(normalized);
  }

  const catalogSuggestions = buildCatalogSuggestions({
    pdfText: text,
    anchors: pdfAnchors,
    llmCatalog,
    template: normalized.template,
    packageTitle,
    destinationSlug,
  });

  let template = normalized.template;
  if (catalogSuggestions.priceNote) {
    const notes = String(template.tripNotes ?? "").trim();
    template = {
      ...template,
      tripNotes: notes
        ? `${notes}\n\n${catalogSuggestions.priceNote}`
        : catalogSuggestions.priceNote,
    };
  }
  const { priceNote: _priceNote, meta: catalogMeta, ...catalogFields } = catalogSuggestions;

  return {
    template,
    catalogSuggestions: catalogFields,
    meta: {
      dayCount: template.days.length,
      segmentCount: template.segments.length,
      model: importModel,
      anchors: {
        durationDays: pdfAnchors.durationDays,
        durationNights: pdfAnchors.durationNights,
        originCity: pdfAnchors.originCity,
        airline: pdfAnchors.airline,
        startingPriceInr: pdfAnchors.startingPriceInr,
        departureDates: pdfAnchors.departureDates,
        hotelTableCaptured: Boolean(pdfAnchors.hotelOptionsText),
        packagePriceBasis: pdfAnchors.priceBasis,
      },
      catalog: catalogMeta,
    },
    status: 200,
  };
}

async function runTextImport({ text, destinationSlug, contextNotes, packageTitle }) {
  const libraryHints = compactLibraryForPrompt(destinationSlug);
  const pdfAnchors = extractPdfAnchors(text);
  const userPayload = buildImportUserPayload({
    text,
    destinationSlug,
    contextNotes,
    packageTitle,
    libraryHints,
    pdfAnchors,
  });
  const importModel = importModelId();
  const started = Date.now();
  const llm = await openRouterChatJson({
    system: buildSystemPrompt(),
    user: JSON.stringify(userPayload),
    model: importModel,
    maxTokens: 16_384,
    timeoutMs: 240_000,
  });
  console.info("itinerary pdf import llm", {
    ms: Date.now() - started,
    textChars: text.length,
    hints: libraryHints.length,
    model: importModel,
    ok: llm.ok,
    code: llm.ok ? undefined : llm.code,
  });
  if (!llm.ok) {
    const status = llm.code === "timeout" ? 504 : 502;
    return { error: llm.message, status };
  }
  return finalizeImportFromLlm({
    llm,
    text,
    pdfAnchors,
    packageTitle,
    destinationSlug,
    importModel,
  });
}

export async function importItineraryTemplateFromPdfText(params) {
  if (!openRouterConfigured()) {
    return {
      error: "OpenRouter is not configured. Set OPENROUTER_API_KEY in the API environment.",
      status: 503,
    };
  }
  return runTextImport(params);
}

export async function importItineraryFromPdfFile({
  buffer,
  destinationSlug,
  contextNotes,
  packageTitle,
}) {
  const extracted = await extractTextFromPdfBuffer(buffer);
  if (extracted.error) {
    return { error: extracted.error, status: extracted.status };
  }

  const result = await importItineraryTemplateFromPdfText({
    text: extracted.text,
    destinationSlug,
    contextNotes,
    packageTitle,
  });

  if (result.error) {
    return result;
  }

  return {
    ...result,
    extraction: {
      pageCount: extracted.pageCount,
      textChars: extracted.text.length,
    },
  };
}
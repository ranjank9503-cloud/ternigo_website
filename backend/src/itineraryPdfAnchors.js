import {
  extractDurationFromText,
  extractPriceBasisFromText,
  extractPriceFromText,
} from "./itineraryPdfCatalog.js";
import { tripListHtmlFromItems, tripListItemsFromHtml } from "./tripListBullets.js";

function collapseSpaces(s) {
  return String(s ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Pull supplier sections and header facts so the LLM + post-process don't miss tables/meta. */
export function extractPdfAnchors(text) {
  const raw = String(text ?? "");
  const anchors = {
    packageTitleLine: "",
    durationNights: null,
    durationDays: null,
    originCity: "",
    airline: "",
    startingPriceInr: null,
    priceBasis: undefined,
    departureDates: "",
    hotelOptionsText: "",
    policyText: "",
    includesCandidates: [],
    excludesCandidates: [],
    dayBriefLines: [],
  };

  const dur = extractDurationFromText(raw, 0);
  anchors.durationNights = dur.durationNights ?? null;
  anchors.durationDays = dur.durationDays ?? null;
  anchors.durationSource = dur.source;

  const airline = raw.match(
    /\b(VietJet(?:\s+Airline)?|IndiGo|Air\s+India|Vietnam\s+Airlines|SpiceJet|Go\s+First)\b/i,
  );
  if (airline) anchors.airline = collapseSpaces(airline[1]);

  const origin = raw.match(/\bEx\s+([A-Za-z][A-Za-z\s]{2,40}?)(?:\s+Departure|\s+Date|\s*\n|$)/i);
  if (origin) anchors.originCity = collapseSpaces(origin[1]);

  const price = extractPriceFromText(raw);
  if (price?.currency === "INR") anchors.startingPriceInr = price.amount;
  anchors.priceBasis = extractPriceBasisFromText(raw);

  const departures = raw.match(/Departure\s+Date[s]?:\s*([^\n]+)/i);
  if (departures) anchors.departureDates = collapseSpaces(departures[1]);

  const hotelBlock = raw.match(
    /HOTEL\s+IN\s+USE([\s\S]{0,4000}?)(?:Series\s+Departure|payment,?\s+passport|Child\s+fare)/i,
  );
  if (hotelBlock) {
    anchors.hotelOptionsText = hotelBlock[1]
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 3500);
  }

  const policyBlock = raw.match(
    /(?:Series\s+Departure|payment,?\s+passport)[\s\S]{0,5000}?$/i,
  );
  if (policyBlock) {
    anchors.policyText = policyBlock[0].replace(/\s+/g, " ").trim().slice(0, 4000);
  }

  const dayBrief = raw.match(/DAY\s+BRIEF\s+ITINERARY[\s\S]{0,3500}?(?:Tour\s+Itinerary|Itinerary\s*:)/i);
  if (dayBrief) {
    anchors.dayBriefLines = dayBrief[0]
      .split(/\n/)
      .map((l) => l.trim())
      .filter((l) => /^Day\s+\d+/i.test(l) || /^\d+\s/.test(l));
  }

  anchors.includesCandidates = harvestIncludeCandidates(raw);
  anchors.excludesCandidates = harvestExcludeCandidates(raw);

  const headline = [
    anchors.durationNights && anchors.durationDays
      ? `${anchors.durationNights}N/${anchors.durationDays}D`
      : "",
    anchors.originCity ? `Ex ${anchors.originCity}` : "",
    anchors.airline,
  ]
    .filter(Boolean)
    .join(" · ");
  anchors.packageTitleLine = headline;

  return anchors;
}

function harvestIncludeCandidates(text) {
  const windowMatch =
    text.match(
      /(?:tour\s+)?package\s+rates?\s+include([\s\S]{0,2200}?)(?:do\s+not\s+include|rates?\s+do\s+not)/i,
    ) ||
    text.match(/(?:what'?s\s+)?included\s*:?\s*([\s\S]{0,2200}?)(?:exclusions?|not\s+included)/i) ||
    text.match(/inclusions?\s*:?\s*([\s\S]{0,2200}?)(?:exclusions?|not\s+included)/i);
  const slice = String(windowMatch?.[1] ?? "").replace(/\s+/g, " ").trim();
  const chunk = slice.length > 60 ? slice : text.replace(/\s+/g, " ");
  const patterns = [
    /hotel\s+accommodation[\s\S]{0,80}?breakfast/i,
    /meals?\s+as\s+specified[\s\S]{0,120}?itinerary/i,
    /\btransportation\b/i,
    /english[\s-]*speaking\s+guide/i,
    /entrance\s+fee[\s\S]{0,60}?itinerary/i,
    /boat\s+trip[\s\S]{0,60}?itinerary/i,
    /\d+\s*bottles?\s+of\s+mineral\s+water/i,
  ];
  const items = [];
  for (const p of patterns) {
    const m = chunk.match(p);
    if (m) items.push(collapseSpaces(m[0]));
  }
  return [...new Set(items)];
}

function harvestExcludeCandidates(text) {
  const windowMatch =
    text.match(
      /(?:tour\s+)?package\s+rates?\s+do\s+not\s+include([\s\S]{0,2800}?)(?:child\s+fare|hotel\s+in\s+use|series\s+departure)/i,
    ) ||
    text.match(/exclusions?\s*:?\s*([\s\S]{0,2800}?)(?:child\s+fare|hotel\s+in\s+use|payment|terms\s+and)/i) ||
    text.match(/not\s+included\s*:?\s*([\s\S]{0,2800}?)(?:child\s+fare|hotel\s+in\s+use|payment)/i);
  const chunk = windowMatch?.[1] ?? "";
  const patterns = [
    /international\s*&\s*domestic\s+airfares?/i,
    /early\s*check-?in[\s\S]{0,40}?late\s*check-?out/i,
    /personal\s+expenses[\s\S]{0,120}?laundry/i,
    /(?:tourguide|tour\s+guide)\s+and\s+driver\s+tips?/i,
    /wax\s+statue\s+museum/i,
    /france\s+wine\s+cellar/i,
    /roller\s*coaster[\s\S]{0,80}?10D\s+movie/i,
    /holiday\s+surcharge/i,
    /others?\s+which\s+are\s+not\s+mentioned/i,
  ];
  const items = [];
  for (const p of patterns) {
    const m = (chunk || text).match(p);
    if (m) items.push(collapseSpaces(m[0]));
  }
  return [...new Set(items)];
}

function pdfMarksAirfareExcluded(text) {
  return /do\s+not\s+include[\s\S]{0,4000}?international\s*&\s*domestic\s+airfares?/i.test(text);
}

function airfareBullet(line) {
  return /international\s*&\s*domestic\s+airfare|domestic\s+airfare|international\s+airfare/i.test(
    line,
  );
}

function mergeUniqueItems(primary, extra) {
  const seen = new Set();
  const out = [];
  for (const line of [...primary, ...extra]) {
    const key = line.toLowerCase().replace(/\s+/g, " ");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return out;
}

/** Fix common LLM mistakes and fold in PDF anchor lists. */
export function reconcileImportedTemplate(template, pdfText, anchors) {
  if (!template || typeof template !== "object") return template;
  const next = { ...template };

  let includes = tripListItemsFromHtml(next.tripIncludes);
  let excludes = tripListItemsFromHtml(next.tripExcludes);

  if (anchors?.includesCandidates?.length) {
    includes = mergeUniqueItems(includes, anchors.includesCandidates);
  }
  if (anchors?.excludesCandidates?.length) {
    excludes = mergeUniqueItems(excludes, anchors.excludesCandidates);
  }

  if (pdfMarksAirfareExcluded(pdfText)) {
    const moved = includes.filter(airfareBullet);
    includes = includes.filter((line) => !airfareBullet(line));
  const airfareLine =
      moved[0]?.replace(/\s*\(.*?included.*?\)\s*/i, "").trim() ||
      "International & domestic airfares";
    if (!excludes.some(airfareBullet)) {
      excludes.push(airfareLine);
    }
  }

  next.tripIncludes = tripListHtmlFromItems(includes);
  next.tripExcludes = tripListHtmlFromItems(excludes);

  const noteParts = [];
  if (anchors?.packageTitleLine) {
    noteParts.push(`Supplier package: ${anchors.packageTitleLine}`);
  }
  if (anchors?.startingPriceInr) {
    noteParts.push(`Starting from INR ${anchors.startingPriceInr.toLocaleString("en-IN")} per person (per supplier PDF).`);
  }
  if (anchors?.departureDates) {
    noteParts.push(`Departure dates: ${anchors.departureDates}`);
  }
  if (anchors?.hotelOptionsText) {
    noteParts.push(`Hotels in use (by tier — confirm at booking):\n${anchors.hotelOptionsText}`);
  }
  if (anchors?.policyText) {
    noteParts.push(`Booking policy:\n${anchors.policyText}`);
  }

  const existingNotes = String(next.tripNotes ?? "").trim();
  const appended = noteParts.join("\n\n");
  if (appended) {
    next.tripNotes = existingNotes
      ? `${existingNotes}\n\n---\n\n${appended}`
      : appended;
  }

  next.days = enrichDaysFromPdf(next.days, pdfText);
  next.route = enrichRouteFromAnchors(next.route, anchors);

  return next;
}

function extractDayMealAndModeLines(text) {
  const byDay = new Map();
  const re = /Day\s+(\d+)\b([^\n]{0,220})/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    const dayNum = Number(m[1]);
    const line = m[2] ?? "";
    const meals = line.match(/\(([^)]+)\)/);
    const mode = line.match(/\b(SIC|PVT|Shuttle\s*Bus)\b/i);
    byDay.set(dayNum, {
      meals: meals ? meals[1] : "",
      mode: mode ? collapseSpaces(mode[1]) : "",
    });
  }
  return byDay;
}

function applyMealCodesToActivities(activities, mealCode) {
  if (!mealCode || !Array.isArray(activities)) return activities;
  const codes = String(mealCode)
    .split(/[,/&]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const hasB = codes.some((c) => /^B\b|breakfast/i.test(c));
  const hasL = codes.some((c) => /^L\b|lunch/i.test(c));
  const hasD = codes.some((c) => /^D\b|dinner/i.test(c));
  const hasBr = codes.some((c) => /^Br\b|brunch/i.test(c));

  return activities.map((act) => {
    const out = { ...act };
    const title = `${act?.title ?? ""} ${act?.description ?? ""}`;
    if (hasB && /breakfast|morning/i.test(title) && !out.mealType) out.mealType = "breakfast";
    if (hasBr && /brunch|break\s+of\s+dawn/i.test(title) && !out.mealType) out.mealType = "other";
    if (hasL && /lunch|buffet/i.test(title) && !out.mealType) out.mealType = "lunch";
    if (hasD && /dinner|evening\s+entertainment/i.test(title) && !out.mealType) out.mealType = "dinner";
    return out;
  });
}

function enrichDaysFromPdf(days, pdfText) {
  if (!Array.isArray(days) || !days.length) return days;
  const hints = extractDayMealAndModeLines(pdfText);

  return days.map((day, index) => {
    const dayNum = index + 1;
    const hint = hints.get(dayNum);
    if (!hint) return day;

    let activities = Array.isArray(day.activities) ? [...day.activities] : [];
    activities = applyMealCodesToActivities(activities, hint.meals);

    if (hint.mode) {
      const modeTag = hint.mode.toUpperCase().includes("SIC")
        ? "SIC"
        : hint.mode.toUpperCase().includes("PVT")
          ? "PVT"
          : hint.mode;
      const modeNote = `Mode: ${modeTag}`;
      const hasMode = activities.some((a) =>
        new RegExp(modeTag, "i").test(`${a?.title ?? ""} ${a?.description ?? ""}`),
      );
      if (!hasMode) {
        activities = activities.map((act, i) => {
          if (i !== 0 || act?.itemType === "transport") return act;
          const desc = String(act.description ?? "").trim();
          return {
            ...act,
            description: desc ? `${desc} (${modeNote})` : modeNote,
          };
        });
      }
    }

    const mealSummary = hint.meals ? `Meals: ${hint.meals}` : "";
    const summary = String(day.summary ?? "").trim();
    const nextSummary =
      mealSummary && !summary.toLowerCase().includes("meals:")
        ? summary
          ? `${summary} (${mealSummary})`
          : mealSummary
        : summary;

    const pickup = pdfText.match(
      /(\d{1,4}\s+[\w\s.'-]+(?:St\.?|Street|Road)[^.\n]{0,80}District\s+\d+)/i,
    );
    if (pickup && /cu\s*chi|ho\s+chi\s+minh\s+city\s*&\s*cu/i.test(`${day.title} ${day.summary}`)) {
      const addr = collapseSpaces(pickup[1]);
      const hasAddr = activities.some((a) => addr.slice(0, 12) === `${a?.description ?? ""}`.slice(0, 12));
      if (!hasAddr) {
        activities = activities.map((act, i) => {
          if (i !== 0) return act;
          const desc = String(act.description ?? "").trim();
          return {
            ...act,
            description: desc ? `${desc} Pickup: ${addr}.` : `Pickup: ${addr}.`,
          };
        });
      }
    }

    return { ...day, summary: nextSummary, activities };
  });
}

function enrichRouteFromAnchors(route, anchors) {
  const stops = Array.isArray(route) ? [...route] : [];
  const origin = String(anchors?.originCity ?? "").trim();
  const airline = String(anchors?.airline ?? "").trim();
  if (!origin && !airline) return stops;

  const firstLabel = String(stops[0]?.label ?? "").toLowerCase();
  if (origin && !firstLabel.includes(origin.toLowerCase().slice(0, 4))) {
    const label = airline ? `${origin} (ex ${origin}, ${airline})` : `${origin}`;
    stops.unshift({
      label,
      transportToNext: "flight",
      transportLabel: airline ? `International flight (${airline})` : "International flight",
    });
  }
  return stops;
}
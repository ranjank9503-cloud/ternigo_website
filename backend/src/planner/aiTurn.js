import { buildItineraryPublic, getPackageBySlugPublic } from "../packages.js";
import { attachMapPinToCandidate } from "./mapPins.js";
import {
  inferDayCountFromText,
  inferPackageSlugFromText,
  inferTravelersFromText,
  listAllPackageCandidates,
} from "./match.js";
import { normalizeSlots } from "./slots.js";
import { runAiPlannerDecision, plannerLlmConfigured } from "./llm.js";
import { BUDGET_BANDS } from "./budget.js";

function mergeSlots(slots, patch) {
  return normalizeSlots({ ...slots, ...patch });
}

async function catalogForLlm() {
  const items = await listAllPackageCandidates();
  return items.map((p) => ({
    slug: p.packageSlug,
    name: p.inquiryName || p.title,
    region: p.region,
    themes: p.themes ?? [],
    highlights: p.highlights,
    typicalDays: p.itineraryDayCount ?? 6,
    priceInr: p.packagePrice,
  }));
}

function validateSlug(slug, catalog) {
  const key = String(slug ?? "").trim().toLowerCase();
  return catalog.some((c) => c.slug === key) ? key : undefined;
}

async function buildPlanTurn(slots, catalog) {
  const pkg = await getPackageBySlugPublic(slots.packageSlug);
  if (!pkg) {
    return { slots, error: "Package not found.", status: 404 };
  }

  let next = slots;
  if (!next.dayCount && pkg.itineraryDayCount) {
    next = mergeSlots(next, { dayCount: pkg.itineraryDayCount });
  }

  const built = await buildItineraryPublic(next.packageSlug, next.dayCount, next.startDate ?? "");
  const candidate = attachMapPinToCandidate({
    packageSlug: pkg.slug,
    destinationSlug: pkg.destinationSlug ?? pkg.slug,
    title: pkg.title,
    inquiryName: pkg.inquiryName,
    region: pkg.region,
    highlights: pkg.highlights,
    packagePrice: pkg.packagePrice,
    themes: pkg.themes ?? [],
    score: 100,
    reasons: ["AI selected"],
  });

  return {
    slots: next,
    assistantMessage: `Here’s your **${next.dayCount}-day** ${pkg.inquiryName ?? pkg.title} plan from Ternigo’s library.`,
    phase: "plan",
    package: {
      slug: pkg.slug,
      title: pkg.title,
      inquiryName: pkg.inquiryName,
      destinationSlug: pkg.destinationSlug ?? pkg.slug,
      packagePrice: pkg.packagePrice,
      priceCurrency: pkg.priceCurrency,
    },
    plan: {
      destinationSlug: pkg.destinationSlug ?? pkg.slug,
      packageSlug: pkg.slug,
      dayCount: next.dayCount,
      startDate: next.startDate ?? null,
      packagePrice: pkg.packagePrice,
      priceCurrency: pkg.priceCurrency ?? "INR",
      segments: built.segments,
      route: built.route,
      tripIncludes: built.tripIncludes,
      tripExcludes: built.tripExcludes,
      days: built.days,
    },
    mapCandidates: [candidate],
    highlightedPackageSlug: pkg.slug,
  };
}

function catalogAsMatchCandidates(catalog) {
  return catalog.map((c) => ({
    packageSlug: c.slug,
    inquiryName: c.name,
    title: c.name,
  }));
}

/** When Groq fails, still honor obvious destination names (Goa, Vietnam, etc.). */
function keywordPlannerDecision(message, catalog) {
  const text = String(message ?? "").trim();
  if (!text) return null;

  const slug = inferPackageSlugFromText(text, catalogAsMatchCandidates(catalog));
  if (!slug) return null;

  const item = catalog.find((c) => c.slug === slug);
  const dayCount = inferDayCountFromText(text) ?? item?.typicalDays ?? 6;
  let travelers = inferTravelersFromText(text);
  if (!travelers && /\bfriends?\b/i.test(text)) travelers = 4;
  if (!travelers) travelers = 2;

  return {
    action: "plan",
    packageSlug: slug,
    dayCount,
    travelers,
    assistantMessage: `Here’s a **${dayCount}-day** ${item?.name ?? slug} plan from Ternigo’s library.`,
  };
}

function mapQuestion(decision) {
  const q = decision.question;
  if (!q?.options?.length) return undefined;

  const options = q.options.map((o) => ({
    value: String(o.value),
    label: String(o.label ?? o.value),
    description: o.description ? String(o.description) : undefined,
  }));

  const valuesAreSlugs = options.every((o) => /^[a-z0-9-]+$/.test(o.value));
  return {
    id: valuesAreSlugs ? "pick_destination" : "pick_custom",
    type: "single_choice",
    prompt: String(q.prompt ?? "One more thing:"),
    options,
  };
}

/**
 * AI-only planner: LLM picks catalog package + composes itinerary (no rule funnel).
 */
export async function runPlannerTurnAi({ slots: rawSlots = {}, message, answer } = {}) {
  if (!plannerLlmConfigured()) {
    return {
      slots: normalizeSlots(rawSlots),
      error: "AI planner requires GROQ_API_KEY and PLANNER_LLM_ENABLED=true.",
      status: 503,
    };
  }

  let slots = normalizeSlots(rawSlots);
  const catalog = await catalogForLlm();

  if (
    answer?.questionId === "pick_destination" ||
    answer?.questionId === "pick_custom"
  ) {
    const slug = validateSlug(answer.value, catalog);
    if (slug) {
      slots = mergeSlots(slots, { packageSlug: slug, destinationSlug: slug });
    }
  } else if (answer?.questionId && answer?.value) {
    if (answer.questionId === "pick_travelers") {
      slots = mergeSlots(slots, { travelers: Number.parseInt(answer.value, 10) || 2 });
    } else if (answer.questionId === "pick_budget") {
      slots = mergeSlots(slots, { budgetBand: answer.value });
    }
  }

  if (!message && !answer && !slots.initialMessage) {
    return {
      slots,
      assistantMessage:
        "Hi — I’m Ternigo’s AI planner. Tell me the trip you want (e.g. beach party in Goa with friends, honeymoon in Vietnam, 5 nights).",
      phase: "intake",
      mapCandidates: [],
    };
  }

  let decision = await runAiPlannerDecision({
    slots,
    message,
    answer,
    catalog,
  });

  if (!decision) {
    decision = keywordPlannerDecision(message ?? slots.initialMessage, catalog);
  }

  if (!decision) {
    return {
      slots,
      error: "AI planner is temporarily unavailable. Try again in a moment.",
      status: 503,
    };
  }

  const assistantMessage = String(decision.assistantMessage ?? "").trim() || "Tell me a bit more about your trip.";

  if (decision.action === "plan") {
    const slug = validateSlug(decision.packageSlug, catalog);
    if (!slug) {
      return {
        slots,
        assistantMessage:
          "I couldn’t match that to a Ternigo package. Which of our destinations would you like?",
        question: {
          id: "pick_destination",
          type: "single_choice",
          prompt: "Pick a destination",
          options: catalog.slice(0, 8).map((c) => ({
            value: c.slug,
            label: c.name,
            description: c.highlights,
          })),
        },
        phase: "shortlist",
        mapCandidates: await listAllPackageCandidates(),
      };
    }

    slots = mergeSlots(slots, {
      packageSlug: slug,
      destinationSlug: slug,
      ...(decision.dayCount ? { dayCount: Number(decision.dayCount) } : {}),
      ...(decision.travelers ? { travelers: Number(decision.travelers) } : {}),
      ...(decision.travelStyle ? { travelStyle: String(decision.travelStyle) } : {}),
      ...(decision.budgetBand && BUDGET_BANDS.some((b) => b.id === decision.budgetBand)
        ? { budgetBand: decision.budgetBand }
        : {}),
      ...(decision.month ? { month: String(decision.month) } : {}),
      ...(message ? { initialMessage: slots.initialMessage || message } : {}),
    });

    return buildPlanTurn(slots, catalog);
  }

  const question = mapQuestion(decision);
  const mapCandidates = (await listAllPackageCandidates()).slice(0, 8);

  return {
    slots: mergeSlots(slots, {
      ...(decision.travelers ? { travelers: Number(decision.travelers) } : {}),
      ...(decision.dayCount ? { dayCount: Number(decision.dayCount) } : {}),
      ...(message && !slots.initialMessage ? { initialMessage: message } : {}),
    }),
    assistantMessage,
    question,
    phase: question ? "clarify" : "intake",
    mapCandidates,
  };
}

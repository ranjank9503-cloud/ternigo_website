import { buildItineraryPublic, getPackageBySlugPublic } from "../packages.js";
import {
  dayCountFromDurationLabel,
  getPlannerBootstrap,
  inferDayCountFromText,
  inferTravelStyleFromText,
  inferTravelersFromText,
  inferPackageSlugFromText,
  listAllPackageCandidates,
  rankPackages,
} from "./match.js";
import { normalizeSlots, slotsReadyForCompose, slotsReadyForShortlist } from "./slots.js";
import { vibeById, inferVibeIdFromText, PLANNER_VIBES } from "./vibes.js";
import { BUDGET_BANDS } from "./budget.js";

const AMBIGUOUS_SCORE_GAP = 10;

function mergeSlots(slots, patch) {
  return normalizeSlots({ ...slots, ...patch });
}

function applyAnswer(slots, answer, bootstrap) {
  if (!answer?.questionId) return slots;
  const value = String(answer.value ?? "").trim();
  if (!value) return slots;

  switch (answer.questionId) {
    case "pick_vibe":
      return mergeSlots(slots, {
        vibeId: value,
        travelStyle: vibeById(value)?.theme ?? slots.travelStyle,
      });
    case "pick_destination":
      return mergeSlots(slots, { packageSlug: value });
    case "pick_duration":
      return mergeSlots(slots, {
        durationLabel: value,
        dayCount: dayCountFromDurationLabel(value),
      });
    case "pick_travel_style":
      return mergeSlots(slots, { travelStyle: value });
    case "pick_travelers":
      return mergeSlots(slots, { travelers: Number.parseInt(value, 10) || 2 });
    case "pick_budget":
      return mergeSlots(slots, { budgetBand: value });
    case "pick_when":
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return mergeSlots(slots, { startDate: value });
      }
      if (bootstrap.durations.includes(value)) {
        return mergeSlots(slots, {
          durationLabel: value,
          dayCount: dayCountFromDurationLabel(value),
        });
      }
      return mergeSlots(slots, { month: value });
    default:
      return slots;
  }
}

function applyMessage(slots, message, bootstrap) {
  let next = { ...slots };
  const text = String(message ?? "").trim();
  if (!text) return next;

  if (!next.initialMessage) next.initialMessage = text;

  const dayFromText = inferDayCountFromText(text);
  if (dayFromText && !next.dayCount) next.dayCount = dayFromText;

  const styleFromText = inferTravelStyleFromText(text, bootstrap.travelStyles);
  if (styleFromText && !next.travelStyle) next.travelStyle = styleFromText;

  const vibeFromText = inferVibeIdFromText(text);
  if (vibeFromText && !next.vibeId) {
    next.vibeId = vibeFromText;
    next.travelStyle = vibeById(vibeFromText)?.theme ?? next.travelStyle;
  }

  const cityMatch = text.match(/\bfrom\s+([A-Za-z\s]+?)(?:\s+for|\s+—|,|\.|$)/i);
  if (cityMatch && !next.originCity) {
    next.originCity = cityMatch[1].trim();
  }

  const travelersFromText = inferTravelersFromText(text);
  if (travelersFromText && !next.travelers) {
    next.travelers = travelersFromText;
  }

  return normalizeSlots(next);
}

function contextualPrompt(slots, kind) {
  const vibe = vibeById(slots.vibeId)?.label;
  switch (kind) {
    case "who":
      if (slots.travelers === 2 || /romantic|wife|husband|honeymoon/i.test(slots.initialMessage ?? "")) {
        return "Sounds like a trip for two — confirm headcount, or tell me if it’s a bigger group:";
      }
      return "Who’s coming along?";
    case "budget":
      return vibe
        ? `For a **${vibe}** trip, here are curated matches from our library. What’s your rough budget per person?`
        : "Here are destinations that fit. What’s your rough budget per person?";
    case "when":
      return "When are you hoping to travel, and for how long?";
    default:
      return "";
  }
}

function vibeQuestion() {
  return {
    id: "pick_vibe",
    type: "single_choice",
    prompt: "Quick vibe check — what are you going for?",
    options: PLANNER_VIBES.map((v, i) => ({
      value: v.id,
      label: `${i + 1}. ${v.label}`,
    })),
  };
}

function travelersQuestion(bootstrap) {
  return {
    id: "pick_travelers",
    type: "single_choice",
    prompt: "How many people are travelling?",
    options: bootstrap.travelerOptions ?? [],
  };
}

function budgetQuestion(bootstrap) {
  return {
    id: "pick_budget",
    type: "single_choice",
    prompt: "Rough budget per person (land package)?",
    options: (bootstrap.budgetBands ?? BUDGET_BANDS).map((b) => ({
      value: b.id,
      label: b.label,
    })),
  };
}

function whenQuestion(slots, bootstrap) {
  const options = (bootstrap.durations ?? []).map((d) => ({ value: d, label: d }));
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  for (const m of months) {
    options.push({ value: m, label: m });
  }
  if (slots.dayCount) {
    options.unshift({
      value: `${slots.dayCount} days`,
      label: `${slots.dayCount} days`,
    });
  }
  return {
    id: "pick_when",
    type: "single_choice",
    prompt: "When are you thinking of travelling?",
    options,
  };
}

function destinationQuestion(candidates) {
  return {
    id: "pick_destination",
    type: "single_choice",
    prompt: "Which destination should we plan?",
    options: candidates.map((c, i) => ({
      value: c.packageSlug,
      label: `${i + 1}. ${c.inquiryName || c.title}`,
      description: c.highlights,
    })),
  };
}

function shortlistMessage(slots, candidates) {
  const origin = slots.originCity ? ` from ${slots.originCity}` : "";
  const vibe = vibeById(slots.vibeId)?.label ?? "your vibe";
  const count = Math.min(candidates.length, 5);
  const noun = count === 1 ? "destination" : "destinations";
  return `For a **${vibe}** trip${origin}, these **${count}** Ternigo ${noun} fit best. Pick one below or keep chatting — pins on the map update as you go.`;
}

async function loadCandidates(slots, text) {
  return rankPackages({
    text,
    vibeId: slots.vibeId,
    budgetBand: slots.budgetBand,
    limit: 8,
  });
}

async function buildPlanTurn(slots, candidates) {
  const pkg = await getPackageBySlugPublic(slots.packageSlug);
  if (!pkg) {
    return { slots, error: "Package not found.", status: 404 };
  }

  if (!slots.dayCount && pkg.itineraryDayCount) {
    slots = mergeSlots(slots, { dayCount: pkg.itineraryDayCount });
  }

  const built = await buildItineraryPublic(
    slots.packageSlug,
    slots.dayCount,
    slots.startDate ?? "",
  );

  const selectedPin =
    candidates.find((c) => c.packageSlug === slots.packageSlug) ??
    (await loadCandidates(slots, slots.initialMessage ?? "")).candidates?.find(
      (c) => c.packageSlug === slots.packageSlug,
    );

  const assistantMessage = `Here’s your **${slots.dayCount}-day** ${pkg.inquiryName ?? pkg.title} plan from Ternigo’s library. Tap **Create trip** to book or refine with our team.`;

  return {
    slots,
    assistantMessage,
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
      dayCount: slots.dayCount,
      startDate: slots.startDate ?? null,
      packagePrice: pkg.packagePrice,
      priceCurrency: pkg.priceCurrency ?? "INR",
      segments: built.segments,
      route: built.route,
      tripIncludes: built.tripIncludes,
      tripExcludes: built.tripExcludes,
      days: built.days,
    },
    candidates,
    mapCandidates: selectedPin ? [selectedPin] : [],
    highlightedPackageSlug: slots.packageSlug,
  };
}

async function tryNamedDestinationFastPath(slots, message, combinedText) {
  const catalog = await listAllPackageCandidates();
  const namedSlug =
    inferPackageSlugFromText(message, catalog) || inferPackageSlugFromText(combinedText, catalog);
  if (!namedSlug) return null;

  let next = mergeSlots(slots, {
    packageSlug: namedSlug,
    destinationSlug: namedSlug,
  });

  if (!next.travelers) {
    next = mergeSlots(next, { travelers: inferTravelersFromText(combinedText) ?? 2 });
  }

  const vibe = inferVibeIdFromText(combinedText);
  if (vibe) {
    next = mergeSlots(next, {
      vibeId: vibe,
      travelStyle: vibeById(vibe)?.theme ?? next.travelStyle,
    });
  }

  const pkg = await getPackageBySlugPublic(namedSlug);
  if (pkg?.itineraryDayCount && !next.dayCount) {
    next = mergeSlots(next, { dayCount: pkg.itineraryDayCount });
  }

  if (!slotsReadyForCompose(next, { namedDestination: true })) {
    return null;
  }

  const { candidates } = await loadCandidates(next, combinedText);
  return buildPlanTurn(next, candidates);
}

import { runPlannerTurnAi } from "./aiTurn.js";
import { plannerLlmConfigured } from "./llm.js";

function plannerMode() {
  const mode = String(process.env.PLANNER_MODE ?? "ai").trim().toLowerCase();
  if (mode === "rules") return "rules";
  if (mode === "ai") return "ai";
  return plannerLlmConfigured() ? "ai" : "rules";
}

/**
 * Entry: named-destination fast path (worked before AI), then AI or rules funnel.
 */
export async function runPlannerTurn(input = {}) {
  const { slots: rawSlots = {}, message, answer } = input;
  const slots = normalizeSlots(rawSlots);
  const combinedText = [slots.initialMessage, message].filter(Boolean).join(" ");

  const answeringChip =
    answer?.questionId === "pick_destination" || answer?.questionId === "pick_custom";
  if (!answeringChip && combinedText.trim()) {
    const fastPath = await tryNamedDestinationFastPath(slots, message, combinedText);
    if (fastPath) return fastPath;
  }

  if (plannerMode() !== "ai") {
    return runPlannerTurnRules(input);
  }

  if (!plannerLlmConfigured()) {
    return runPlannerTurnRules(input);
  }

  const aiResult = await runPlannerTurnAi(input);
  if (aiResult?.status === 503) {
    console.warn("planner: AI turn failed, falling back to rules funnel");
    const rulesResult = await runPlannerTurnRules(input);
    if (!rulesResult.error) return rulesResult;
  }
  return aiResult;
}

/**
 * Mindtrip-style funnel (deterministic rules).
 */
async function runPlannerTurnRules({ slots: rawSlots = {}, message, answer } = {}) {
  const bootstrap = await getPlannerBootstrap();
  let slots = normalizeSlots(rawSlots);

  if (answer) {
    slots = applyAnswer(slots, answer, bootstrap);
  }

  const combinedText = [slots.initialMessage, message].filter(Boolean).join(" ");
  if (message) {
    slots = applyMessage(slots, message, bootstrap);
  }

  if (!combinedText.trim() && !slots.packageSlug) {
    return {
      slots,
      assistantMessage:
        "Hey — I’m your Ternigo trip planner. Tell me what you’re planning (e.g. “Bachelor trip from Bengaluru for 5 nights” or “Honeymoon in Bali”).",
      phase: "intake",
      mapCandidates: [],
    };
  }

  const fastPath = await tryNamedDestinationFastPath(slots, message, combinedText);
  if (fastPath) {
    return fastPath;
  }

  if (!slots.vibeId) {
    const inferred = inferVibeIdFromText(combinedText);
    if (inferred) {
      slots = mergeSlots(slots, {
        vibeId: inferred,
        travelStyle: vibeById(inferred)?.theme,
      });
    } else {
      return {
        slots,
        assistantMessage: "Love it. First, a quick vibe check:",
        question: vibeQuestion(),
        phase: "vibe",
        mapCandidates: [],
      };
    }
  }

  if (!slots.travelers) {
    const { candidates } = await loadCandidates(slots, combinedText);
    const preview = candidates.slice(0, 8);
    return {
      slots,
      assistantMessage: preview.length
        ? `${contextualPrompt(slots, "who")}\n\n${shortlistMessage(slots, preview)}`
        : contextualPrompt(slots, "who"),
      question: travelersQuestion(bootstrap),
      phase: "who",
      mapCandidates: preview,
    };
  }

  if (!slots.budgetBand) {
    const { candidates } = await loadCandidates(slots, combinedText);
    const top = candidates.slice(0, 8);
    return {
      slots,
      assistantMessage: `${contextualPrompt(slots, "budget")}\n\n${shortlistMessage(slots, top)}`,
      question: budgetQuestion(bootstrap),
      phase: "budget",
      mapCandidates: top,
    };
  }

  if (!slots.dayCount && !slots.durationLabel && !slots.month && !slots.startDate) {
    const { candidates } = await loadCandidates(slots, combinedText);
    return {
      slots,
      assistantMessage: contextualPrompt(slots, "when"),
      question: whenQuestion(slots, bootstrap),
      phase: "when",
      mapCandidates: candidates,
    };
  }

  if (!slots.dayCount && slots.durationLabel) {
    slots = mergeSlots(slots, { dayCount: dayCountFromDurationLabel(slots.durationLabel) });
  }

  const { candidates, error, status } = await loadCandidates(slots, combinedText);
  if (error) {
    return { slots, error, status };
  }

  if (!slots.packageSlug) {
    const explicitSlug = inferPackageSlugFromText(
      [message, combinedText].filter(Boolean).join(" "),
      candidates,
    );
    if (explicitSlug) {
      const pick = candidates.find((c) => c.packageSlug === explicitSlug);
      slots = mergeSlots(slots, {
        packageSlug: explicitSlug,
        destinationSlug: pick?.destinationSlug ?? explicitSlug,
      });
    } else {
      const top = candidates[0];
      const second = candidates[1];
      const ambiguous =
        top &&
        second &&
        top.score > 0 &&
        second.score > 0 &&
        top.score - second.score < AMBIGUOUS_SCORE_GAP;

      if (ambiguous) {
        return {
          slots,
          assistantMessage: shortlistMessage(slots, candidates),
          question: destinationQuestion(candidates.slice(0, 5)),
          phase: "shortlist",
          mapCandidates: candidates,
        };
      }

      if (top) {
        slots = mergeSlots(slots, {
          packageSlug: top.packageSlug,
          destinationSlug: top.destinationSlug,
        });
      }
    }
  }

  const pkg = await getPackageBySlugPublic(slots.packageSlug);
  if (!pkg) {
    return { slots, error: "Package not found.", status: 404 };
  }

  if (!slots.dayCount && pkg.itineraryDayCount) {
    slots = mergeSlots(slots, { dayCount: pkg.itineraryDayCount });
  }

  if (!slotsReadyForCompose(slots)) {
    if (!slots.dayCount && bootstrap.durations?.length) {
      return {
        slots,
        assistantMessage: `Almost done — how many days in ${pkg.inquiryName ?? pkg.title}?`,
        question: whenQuestion(slots, bootstrap),
        phase: "when",
        mapCandidates: candidates,
      };
    }
  }

  if (!slotsReadyForCompose(slots)) {
    return {
      slots,
      assistantMessage: "A few more details and I’ll build your itinerary.",
      phase: "clarify",
      mapCandidates: candidates,
    };
  }

  return buildPlanTurn(slots, candidates);
}

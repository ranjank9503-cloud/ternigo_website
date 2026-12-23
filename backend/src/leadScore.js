/**
 * Lead score: additive base + combinatorial rules (budget, destination, persona, urgency).
 * Scoring bands align with CRM routing tiers (HOT_VIP / WARM / COLD_NURTURE).
 */

const SCORE_BUDGETS = ["35k-50k", "50k-85k", "85k-1.5L", "1.5L+"];

const PREMIUM_DESTINATIONS = new Set(["Maldives", "Europe", "Luxury Bali"]);

const PLANNER_BAND_TO_SCORE_BUDGET = {
  under_50k: "35k-50k",
  "50_100k": "50k-85k",
  "100_200k": "85k-1.5L",
  "200k_plus": "1.5L+",
};

function normalizeBudget(raw) {
  const v = String(raw ?? "").trim();
  if (SCORE_BUDGETS.includes(v)) return v;
  if (PLANNER_BAND_TO_SCORE_BUDGET[v]) return PLANNER_BAND_TO_SCORE_BUDGET[v];
  const lower = v.toLowerCase();
  if (lower.includes("2l") || lower.includes("1.5l") || lower.includes("200")) return "1.5L+";
  if (lower.includes("1l") || lower.includes("85")) return "85k-1.5L";
  if (lower.includes("50k")) return "50k-85k";
  return "50k-85k";
}

function normalizeDestination(destinationLabel, packageSlug, budget) {
  const hay = `${destinationLabel ?? ""} ${packageSlug ?? ""}`.toLowerCase();
  if (hay.includes("maldives")) return "Maldives";
  if (
    hay.includes("europe") ||
    hay.includes("switzerland") ||
    hay.includes("france") ||
    hay.includes("italy") ||
    hay.includes("spain") ||
    hay.includes("greece") ||
    hay.includes("austria") ||
    hay.includes("netherlands")
  ) {
    return "Europe";
  }
  if (hay.includes("bali")) {
    if (budget === "1.5L+" || budget === "85k-1.5L") return "Luxury Bali";
    return "Bali";
  }
  if (hay.includes("vietnam")) return "Vietnam";
  if (hay.includes("thailand") || hay.includes("bangkok") || hay.includes("pattaya")) return "Thailand";
  if (hay.includes("dubai")) return "Dubai";
  if (hay.includes("sri lanka") || hay.includes("sri-lanka")) return "Sri Lanka";
  const label = String(destinationLabel ?? "").trim();
  return label || "Other";
}

function normalizePersona(travelStyle, tripContext = {}) {
  const style = String(travelStyle ?? "").toLowerCase();
  const vibe = String(tripContext?.slots?.vibeId ?? "").toLowerCase();
  const hay = `${style} ${vibe}`;
  if (hay.includes("honeymoon") || hay.includes("couple")) return "Honeymoon";
  if (hay.includes("family")) return "Family";
  if (hay.includes("group")) return "Group";
  if (hay.includes("solo")) return "Solo";
  if (style.includes("young professional")) return "Solo";
  return "Other";
}

function daysToTravel(departureDate, monthHint) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const iso = String(departureDate ?? "").trim();
  if (iso) {
    const dep = new Date(iso);
    if (!Number.isNaN(dep.getTime())) {
      return Math.max(0, Math.ceil((dep.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)));
    }
  }
  const month = String(monthHint ?? "").trim();
  if (month) {
    const parsed = new Date(`${month} 1`);
    if (!Number.isNaN(parsed.getTime())) {
      return Math.max(0, Math.ceil((parsed.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)));
    }
  }
  return 90;
}

/**
 * Build scoring payload from a deal-shaped record (before or after persistence).
 */
export function buildLeadScorePayloadFromDeal(deal = {}) {
  const req = deal.requirements && typeof deal.requirements === "object" ? deal.requirements : {};
  const slots = deal.tripContext?.slots ?? {};

  const budget = normalizeBudget(
    req.leadBudget ?? req.budget ?? req.budgetBand ?? slots.budgetBand,
  );
  const dest = normalizeDestination(
    deal.destinationLabel ?? deal.destination_label,
    deal.packageSlug ?? deal.package_slug ?? deal.selectedPackageSlug,
    budget,
  );
  const persona = normalizePersona(deal.travelStyle ?? deal.travel_style, deal.tripContext);
  const days = daysToTravel(
    deal.departureDate ?? deal.departure_date,
    slots.month,
  );
  const flights_booked = Boolean(
    req.flightsBooked ?? req.flights_booked ?? slots.flightsBooked ?? false,
  );
  const paxRaw = deal.travelers ?? slots.travelers;
  const pax_count =
    paxRaw != null && Number.isFinite(Number(paxRaw)) && Number(paxRaw) > 0
      ? Math.round(Number(paxRaw))
      : 2;

  return { budget, dest, persona, days_to_travel: days, flights_booked, pax_count };
}

/** Additive base score (0–100) before combinatorial rules. */
export function calculateBaseScore(payload, weights = null) {
  let score = 0;

  const budgetPoints = weights?.budget ?? {
    "35k-50k": 18,
    "50k-85k": 28,
    "85k-1.5L": 42,
    "1.5L+": 58,
    default: 22,
  };
  score += budgetPoints[payload.budget] ?? budgetPoints.default ?? 22;

  const dest = payload.dest ?? payload.destination;
  const destPoints = weights?.destination ?? {
    Maldives: 18,
    Europe: 16,
    "Luxury Bali": 14,
    Dubai: 10,
    Thailand: 8,
    Vietnam: 8,
    "Sri Lanka": 8,
    Bali: 6,
    default: 8,
  };
  score += destPoints[dest] ?? destPoints.default ?? 8;

  const personaPoints = weights?.persona ?? {
    Honeymoon: 12,
    Family: 10,
    Group: 10,
    Solo: 6,
    default: 6,
  };
  score += personaPoints[payload.persona] ?? personaPoints.default ?? 6;

  const urgency = weights?.urgency ?? {};
  const days = Number(payload.days_to_travel ?? 90);
  if (days <= 14) score += urgency.days14 ?? 18;
  else if (days <= 30) score += urgency.days30 ?? 14;
  else if (days <= 60) score += urgency.days60 ?? 8;
  else if (days <= 90) score += urgency.days90 ?? 4;

  if (payload.flights_booked) score += weights?.flightsBooked ?? 15;

  const pax = Number(payload.pax_count ?? 2);
  if (pax >= 4) score += weights?.pax4 ?? 8;
  else if (pax >= 3) score += weights?.pax3 ?? 5;

  return Math.min(Math.max(Math.round(score), 0), 100);
}

export function calculateCombinatorialLeadScore(payload, weights = null) {
  const base_score = calculateBaseScore(payload, weights);

  const budget = payload.budget;
  const dest = payload.dest ?? payload.destination;
  const persona = payload.persona;
  const days = Number(payload.days_to_travel ?? 90);
  const flights_booked = Boolean(payload.flights_booked);
  const pax_count = Number(payload.pax_count ?? 2);

  let final_score;
  let combo_flag;

  if (budget === "1.5L+" && PREMIUM_DESTINATIONS.has(dest) && persona === "Honeymoon") {
    final_score = 95;
    combo_flag = "HOLY_TRINITY_VIP";
  } else if (
    (budget === "35k-50k" || budget === "50k-85k") &&
    (dest === "Maldives" || dest === "Europe")
  ) {
    final_score = Math.min(base_score, 35);
    combo_flag = "BUDGET_DESTINATION_MISMATCH";
  } else if (days <= 30 && flights_booked) {
    final_score = Math.min(Math.round(base_score * 1.35), 100);
    combo_flag = "HIGH_CONVERSION_IMPULSE";
  } else if (
    (persona === "Family" || persona === "Group") &&
    pax_count >= 3 &&
    (budget === "85k-1.5L" || budget === "1.5L+")
  ) {
    final_score = Math.min(Math.round(base_score * 1.25), 100);
    combo_flag = "HIGH_AOV_GROUP";
  } else {
    final_score = base_score;
    combo_flag = "STANDARD_ADDITIVE";
  }

  const hotMin = weights?.tierHotMin ?? 80;
  const warmMin = weights?.tierWarmMin ?? weights?.qualifyThreshold ?? 50;
  let tier;
  let sla;
  if (final_score >= hotMin) {
    tier = "HOT_VIP";
    sla = "10_MINUTES";
  } else if (final_score >= warmMin) {
    tier = "WARM";
    sla = "2_HOURS";
  } else {
    tier = "COLD_NURTURE";
    sla = "AUTOMATED_BOT";
  }

  return {
    final_score,
    base_score,
    combo_flag,
    tier,
    sla,
    inputs: payload,
  };
}

export function scoreDealInput(deal) {
  const payload = buildLeadScorePayloadFromDeal(deal);
  return calculateCombinatorialLeadScore(payload);
}

const BUDGET_POINTS = {
  "35k-50k": 18,
  "50k-85k": 28,
  "85k-1.5L": 42,
  "1.5L+": 58,
};

const DEST_POINTS = {
  Maldives: 18,
  Europe: 16,
  "Luxury Bali": 14,
  Dubai: 10,
  Thailand: 8,
  Vietnam: 8,
  "Sri Lanka": 8,
  Bali: 6,
};

const PERSONA_POINTS = {
  Honeymoon: 12,
  Family: 10,
  Group: 10,
  Solo: 6,
};

const BUDGET_LABELS = {
  "35k-50k": "₹35k–50k",
  "50k-85k": "₹50k–85k",
  "85k-1.5L": "₹85k–1.5L",
  "1.5L+": "₹1.5L+",
};

function urgencyFactor(days) {
  const d = Number(days ?? 90);
  if (d <= 14) return { label: `Departure in ${d} days (≤14)`, points: 18 };
  if (d <= 30) return { label: `Departure in ${d} days (≤30)`, points: 14 };
  if (d <= 60) return { label: `Departure in ${d} days (≤60)`, points: 8 };
  if (d <= 90) return { label: `Departure in ${d} days (≤90)`, points: 4 };
  return { label: `Departure in ${d} days (>90)`, points: 0 };
}

function comboAdjustmentNote(scored) {
  const { combo_flag, base_score, final_score, inputs: p } = scored;
  switch (combo_flag) {
    case "HOLY_TRINITY_VIP":
      return `VIP combo: ${BUDGET_LABELS[p.budget] ?? p.budget} × ${p.dest} × ${p.persona} → score set to ${final_score} (base was ${base_score}).`;
    case "BUDGET_DESTINATION_MISMATCH":
      return `Budget × destination mismatch: capped at ${final_score} (base was ${base_score}).`;
    case "HIGH_CONVERSION_IMPULSE":
      return `Impulse boost: departing ≤30 days with flights booked → +35% (base ${base_score} → ${final_score}).`;
    case "HIGH_AOV_GROUP":
      return `Group AOV boost: ${p.pax_count} pax, premium budget → +25% (base ${base_score} → ${final_score}).`;
    case "STANDARD_ADDITIVE":
      return final_score === base_score
        ? `No combo rule applied; final equals base (${final_score}).`
        : `Final score ${final_score} (base ${base_score}).`;
    default:
      return null;
  }
}

/** Human-readable breakdown for CRM tooltips (recomputed from current deal fields). */
export function explainLeadScoreForDeal(deal) {
  const payload = buildLeadScorePayloadFromDeal(deal);
  const scored = calculateCombinatorialLeadScore(payload);
  const dest = payload.dest ?? payload.destination;

  const factors = [
    {
      key: "budget",
      label: `Budget band: ${BUDGET_LABELS[payload.budget] ?? payload.budget}`,
      points: BUDGET_POINTS[payload.budget] ?? 22,
    },
    {
      key: "destination",
      label: `Destination: ${dest}`,
      points: DEST_POINTS[dest] ?? 8,
    },
    {
      key: "persona",
      label: `Traveller type: ${payload.persona}`,
      points: PERSONA_POINTS[payload.persona] ?? 6,
    },
    urgencyFactor(payload.days_to_travel),
  ];

  if (payload.flights_booked) {
    factors.push({ key: "flights", label: "Flights already booked", points: 15 });
  }

  const pax = Number(payload.pax_count ?? 2);
  if (pax >= 4) {
    factors.push({ key: "pax", label: `${pax} travellers (4+)`, points: 8 });
  } else if (pax >= 3) {
    factors.push({ key: "pax", label: `${pax} travellers (3+)`, points: 5 });
  }

  const comboNote = comboAdjustmentNote({ ...scored, inputs: payload });

  let tierLabel;
  if (scored.tier === "HOT_VIP") tierLabel = "Hot VIP (≥80)";
  else if (scored.tier === "WARM") tierLabel = "Warm (50–79)";
  else tierLabel = "Cold / nurture (<50)";

  return {
    factors,
    baseScore: scored.base_score,
    finalScore: scored.final_score,
    comboFlag: scored.combo_flag,
    comboNote,
    tier: scored.tier,
    tierLabel,
    sla: scored.sla,
    inputs: payload,
  };
}

/** First human follow-up after ingest, derived from tier SLA policy. */
export function nextFollowUpForLeadTier(tier, now = new Date()) {
  let minutes;
  switch (tier) {
    case "HOT_VIP":
      minutes = 10;
      break;
    case "WARM":
      minutes = 120;
      break;
    case "COLD_NURTURE":
      minutes = 24 * 60;
      break;
    default:
      minutes = 15;
  }
  return new Date(now.getTime() + minutes * 60 * 1000).toISOString();
}

export function leadTierFirstTouchWarnMinutes(tier) {
  switch (tier) {
    case "HOT_VIP":
      return 10;
    case "COLD_NURTURE":
      return 60;
    default:
      return null;
  }
}

export function leadTierFirstTouchBreachMinutes(tier) {
  switch (tier) {
    case "HOT_VIP":
      return 20;
    case "COLD_NURTURE":
      return 120;
    default:
      return null;
  }
}

/**
 * Client-side lead score explanation (mirrors backend/src/leadScore.js for CRM tooltips).
 * Keep in sync when scoring rules change.
 */

import type { DealRecord, LeadScoreExplanation } from "@/lib/adminCrmApi";

const SCORE_BUDGETS = ["35k-50k", "50k-85k", "85k-1.5L", "1.5L+"] as const;
const PREMIUM_DESTINATIONS = new Set(["Maldives", "Europe", "Luxury Bali"]);

const PLANNER_BAND_TO_SCORE_BUDGET: Record<string, string> = {
  under_50k: "35k-50k",
  "50_100k": "50k-85k",
  "100_200k": "85k-1.5L",
  "200k_plus": "1.5L+",
};

function normalizeBudget(raw: unknown) {
  const v = String(raw ?? "").trim();
  if (SCORE_BUDGETS.includes(v as (typeof SCORE_BUDGETS)[number])) return v;
  if (PLANNER_BAND_TO_SCORE_BUDGET[v]) return PLANNER_BAND_TO_SCORE_BUDGET[v];
  const lower = v.toLowerCase();
  if (lower.includes("2l") || lower.includes("1.5l") || lower.includes("200")) return "1.5L+";
  if (lower.includes("1l") || lower.includes("85")) return "85k-1.5L";
  if (lower.includes("50k")) return "50k-85k";
  return "50k-85k";
}

function normalizeDestination(destinationLabel?: string, packageSlug?: string, budget?: string) {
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

function normalizePersona(travelStyle?: string, tripContext: DealRecord["tripContext"] = {}) {
  const style = String(travelStyle ?? "").toLowerCase();
  const vibe = String(tripContext?.slots?.vibeId ?? "").toLowerCase();
  const hay = `${style} ${vibe}`;
  if (hay.includes("honeymoon") || hay.includes("couple")) return "Honeymoon";
  if (hay.includes("family")) return "Family";
  if (hay.includes("group")) return "Group";
  if (hay.includes("solo")) return "Solo";
  if (style.includes("young professional")) return "Solo";
  if (style.includes("adventure")) return "Other";
  return "Other";
}

function daysToTravel(departureDate?: string | null, monthHint?: string) {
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

type ScorePayload = {
  budget: string;
  dest: string;
  persona: string;
  days_to_travel: number;
  flights_booked: boolean;
  pax_count: number;
};

function buildPayload(deal: Partial<DealRecord>): ScorePayload {
  const req =
    deal.requirements && typeof deal.requirements === "object" ? deal.requirements : {};
  const slots = deal.tripContext?.slots ?? {};
  const budget = normalizeBudget(
    (req as Record<string, unknown>).leadBudget ??
      (req as Record<string, unknown>).budget ??
      (req as Record<string, unknown>).budgetBand ??
      slots.budgetBand,
  );
  const slug =
    (deal as { packageSlug?: string }).packageSlug ?? deal.selectedPackageSlug ?? "";
  const dest = normalizeDestination(deal.destinationLabel, slug, budget);
  const persona = normalizePersona(deal.travelStyle, deal.tripContext);
  const days = daysToTravel(deal.departureDate, slots.month);
  const slotRecord = slots as Record<string, unknown>;
  const flights_booked = Boolean(
    (req as Record<string, unknown>).flightsBooked ??
      (req as Record<string, unknown>).flights_booked ??
      slotRecord.flightsBooked ??
      false,
  );
  const paxRaw = deal.travelers ?? slots.travelers;
  const pax_count =
    paxRaw != null && Number.isFinite(Number(paxRaw)) && Number(paxRaw) > 0
      ? Math.round(Number(paxRaw))
      : 2;
  return { budget, dest, persona, days_to_travel: days, flights_booked, pax_count };
}

function calculateBaseScore(payload: ScorePayload) {
  let score = 0;
  const budgetPoints: Record<string, number> = {
    "35k-50k": 18,
    "50k-85k": 28,
    "85k-1.5L": 42,
    "1.5L+": 58,
  };
  score += budgetPoints[payload.budget] ?? 22;
  const destPoints: Record<string, number> = {
    Maldives: 18,
    Europe: 16,
    "Luxury Bali": 14,
    Dubai: 10,
    Thailand: 8,
    Vietnam: 8,
    "Sri Lanka": 8,
    Bali: 6,
  };
  score += destPoints[payload.dest] ?? 8;
  const personaPoints: Record<string, number> = {
    Honeymoon: 12,
    Family: 10,
    Group: 10,
    Solo: 6,
  };
  score += personaPoints[payload.persona] ?? 6;
  const days = payload.days_to_travel;
  if (days <= 14) score += 18;
  else if (days <= 30) score += 14;
  else if (days <= 60) score += 8;
  else if (days <= 90) score += 4;
  if (payload.flights_booked) score += 15;
  if (payload.pax_count >= 4) score += 8;
  else if (payload.pax_count >= 3) score += 5;
  return Math.min(Math.max(Math.round(score), 0), 100);
}

function calculateCombinatorial(payload: ScorePayload) {
  const base_score = calculateBaseScore(payload);
  let final_score: number;
  let combo_flag: string;

  if (
    payload.budget === "1.5L+" &&
    PREMIUM_DESTINATIONS.has(payload.dest) &&
    payload.persona === "Honeymoon"
  ) {
    final_score = 95;
    combo_flag = "HOLY_TRINITY_VIP";
  } else if (
    (payload.budget === "35k-50k" || payload.budget === "50k-85k") &&
    (payload.dest === "Maldives" || payload.dest === "Europe")
  ) {
    final_score = Math.min(base_score, 35);
    combo_flag = "BUDGET_DESTINATION_MISMATCH";
  } else if (payload.days_to_travel <= 30 && payload.flights_booked) {
    final_score = Math.min(Math.round(base_score * 1.35), 100);
    combo_flag = "HIGH_CONVERSION_IMPULSE";
  } else if (
    (payload.persona === "Family" || payload.persona === "Group") &&
    payload.pax_count >= 3 &&
    (payload.budget === "85k-1.5L" || payload.budget === "1.5L+")
  ) {
    final_score = Math.min(Math.round(base_score * 1.25), 100);
    combo_flag = "HIGH_AOV_GROUP";
  } else {
    final_score = base_score;
    combo_flag = "STANDARD_ADDITIVE";
  }

  let tier: string;
  let sla: string;
  if (final_score >= 80) {
    tier = "HOT_VIP";
    sla = "10_MINUTES";
  } else if (final_score >= 50) {
    tier = "WARM";
    sla = "2_HOURS";
  } else {
    tier = "COLD_NURTURE";
    sla = "AUTOMATED_BOT";
  }

  return { final_score, base_score, combo_flag, tier, sla };
}

const BUDGET_POINTS: Record<string, number> = {
  "35k-50k": 18,
  "50k-85k": 28,
  "85k-1.5L": 42,
  "1.5L+": 58,
};

const DEST_POINTS: Record<string, number> = {
  Maldives: 18,
  Europe: 16,
  "Luxury Bali": 14,
  Dubai: 10,
  Thailand: 8,
  Vietnam: 8,
  "Sri Lanka": 8,
  Bali: 6,
};

const PERSONA_POINTS: Record<string, number> = {
  Honeymoon: 12,
  Family: 10,
  Group: 10,
  Solo: 6,
};

const BUDGET_LABELS: Record<string, string> = {
  "35k-50k": "₹35k–50k",
  "50k-85k": "₹50k–85k",
  "85k-1.5L": "₹85k–1.5L",
  "1.5L+": "₹1.5L+",
};

function urgencyFactor(days: number) {
  const d = Number(days ?? 90);
  if (d <= 14) return { key: "urgency", label: `Departure in ${d} days (≤14)`, points: 18 };
  if (d <= 30) return { key: "urgency", label: `Departure in ${d} days (≤30)`, points: 14 };
  if (d <= 60) return { key: "urgency", label: `Departure in ${d} days (≤60)`, points: 8 };
  if (d <= 90) return { key: "urgency", label: `Departure in ${d} days (≤90)`, points: 4 };
  return { key: "urgency", label: `Departure in ${d} days (>90)`, points: 0 };
}

function comboNote(
  combo_flag: string,
  base_score: number,
  final_score: number,
  p: ScorePayload,
) {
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

/** Explain score from deal fields (works without API `leadScoreExplanation`). */
export function explainLeadScoreForDealClient(deal: Partial<DealRecord>): LeadScoreExplanation {
  const payload = buildPayload(deal);
  const scored = calculateCombinatorial(payload);

  const factors = [
    {
      key: "budget",
      label: `Budget band: ${BUDGET_LABELS[payload.budget] ?? payload.budget}`,
      points: BUDGET_POINTS[payload.budget] ?? 22,
    },
    {
      key: "destination",
      label: `Destination: ${payload.dest}`,
      points: DEST_POINTS[payload.dest] ?? 8,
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
  if (payload.pax_count >= 4) {
    factors.push({ key: "pax", label: `${payload.pax_count} travellers (4+)`, points: 8 });
  } else if (payload.pax_count >= 3) {
    factors.push({ key: "pax", label: `${payload.pax_count} travellers (3+)`, points: 5 });
  }

  let tierLabel: string;
  if (scored.tier === "HOT_VIP") tierLabel = "Hot VIP (≥80)";
  else if (scored.tier === "WARM") tierLabel = "Warm (50–79)";
  else tierLabel = "Cold / nurture (<50)";

  return {
    factors,
    baseScore: scored.base_score,
    finalScore: scored.final_score,
    comboFlag: scored.combo_flag,
    comboNote: comboNote(scored.combo_flag, scored.base_score, scored.final_score, payload),
    tier: scored.tier,
    tierLabel,
    sla: scored.sla,
    inputs: {
      budget: payload.budget,
      dest: payload.dest,
      persona: payload.persona,
      days_to_travel: payload.days_to_travel,
      flights_booked: payload.flights_booked,
      pax_count: payload.pax_count,
    },
  };
}

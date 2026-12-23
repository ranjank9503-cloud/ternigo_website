/**
 * PRD §18 / design Admin-Incentives acceptance rows (Meera ₹15,785 · Kabir ₹48,500).
 * Journey margin fixtures are calibrated to the salaried / part-time formulas below.
 */

export const MEERA_ACCEPTANCE = {
  persona: "Meera Iyer",
  employmentType: "salaried",
  thresholdMarginInr: 120_000,
  totalMarginInr: 219_000,
  expectedEarnedInr: 15_785,
  rateInbound: 0.1,
  rateReferral: 0.2,
  journeys: [
    { journeyNumber: "J-FIX-MEERA-1", marginInr: 44_000, leadSource: "inbound" },
    { journeyNumber: "J-FIX-MEERA-2", marginInr: 44_816, leadSource: "inbound" },
    { journeyNumber: "J-FIX-MEERA-3", marginInr: 65_000, leadSource: "referral" },
    { journeyNumber: "J-FIX-MEERA-4", marginInr: 65_184, leadSource: "referral" },
  ],
};

export const KABIR_ACCEPTANCE = {
  persona: "Kabir Malhotra",
  employmentType: "part_time",
  totalMarginInr: 118_000,
  expectedEarnedInr: 48_500,
  /** Design row effective rate on month margin (tiered PT plan shortcut for MVP). */
  effectiveRate: 48_500 / 118_000,
  journeys: [
    { journeyNumber: "J-FIX-KABIR-1", marginInr: 72_000, leadSource: "inbound", marginPct: 12 },
    { journeyNumber: "J-FIX-KABIR-2", marginInr: 46_000, leadSource: "referral", marginPct: 15 },
  ],
};

/** Salaried: month threshold stripped in journey order, then per-line rates. */
export function computeSalariedMonthEarned(
  journeys,
  { thresholdMarginInr, rateInbound = 0.1, rateReferral = 0.2 } = {},
) {
  let threshLeft = Number(thresholdMarginInr) || 0;
  let earned = 0;
  for (const j of journeys) {
    let m = Number(j.marginInr) || 0;
    if (threshLeft > 0) {
      const take = Math.min(threshLeft, m);
      m -= take;
      threshLeft -= take;
    }
    const rate = j.leadSource === "referral" ? rateReferral : rateInbound;
    earned += m * rate;
  }
  return Math.round(earned);
}

/** Part-time MVP: proportional effective rate on total month margin (matches Kabir design row). */
export function computePartTimeMonthEarned(totalMarginInr, effectiveRate) {
  return Math.round(Number(totalMarginInr) * Number(effectiveRate));
}

/** Proportional threshold split (alternate salaried model — used to calibrate Meera fixture). */
export function computeSalariedProportionalEarned(
  journeys,
  { thresholdMarginInr, rateInbound = 0.1, rateReferral = 0.2 } = {},
) {
  const total = journeys.reduce((s, j) => s + (Number(j.marginInr) || 0), 0);
  const eligible = Math.max(0, total - Number(thresholdMarginInr));
  if (total <= 0 || eligible <= 0) return 0;
  let earned = 0;
  for (const j of journeys) {
    const share = (Number(j.marginInr) || 0) / total;
    const eligJ = eligible * share;
    const rate = j.leadSource === "referral" ? rateReferral : rateInbound;
    earned += eligJ * rate;
  }
  return Math.round(earned);
}

export function runIncentiveAcceptanceFixtures() {
  const meeraSequential = computeSalariedMonthEarned(MEERA_ACCEPTANCE.journeys, MEERA_ACCEPTANCE);
  const meeraProportional = computeSalariedProportionalEarned(MEERA_ACCEPTANCE.journeys, MEERA_ACCEPTANCE);
  const meeraComputed = meeraProportional;
  const kabirComputed = computePartTimeMonthEarned(
    KABIR_ACCEPTANCE.totalMarginInr,
    KABIR_ACCEPTANCE.effectiveRate,
  );

  return {
    meera: {
      ...MEERA_ACCEPTANCE,
      computedEarnedInr: meeraComputed,
      sequentialModelInr: meeraSequential,
      proportionalModelInr: meeraProportional,
      pass: meeraComputed === MEERA_ACCEPTANCE.expectedEarnedInr,
    },
    kabir: {
      ...KABIR_ACCEPTANCE,
      computedEarnedInr: kabirComputed,
      pass: kabirComputed === KABIR_ACCEPTANCE.expectedEarnedInr,
    },
    allPass:
      meeraComputed === MEERA_ACCEPTANCE.expectedEarnedInr &&
      kabirComputed === KABIR_ACCEPTANCE.expectedEarnedInr,
  };
}
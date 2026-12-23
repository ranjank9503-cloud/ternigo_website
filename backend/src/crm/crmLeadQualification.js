/** LQE six required fields (design R3 / Leads-board). */

export const QUALIFICATION_FIELD_DEFS = [
  { key: "destination", label: "Destination", field: "destinationLabel" },
  { key: "budget", label: "Budget band", field: "budgetBand" },
  { key: "dates", label: "Departure date", field: "departureDate" },
  { key: "travelers", label: "Travellers (pax)", field: "travelersCount" },
  { key: "source", label: "Lead source", field: "leadSource" },
  { key: "decisionMaker", label: "Decision maker", field: "decisionMaker" },
];

export function qualificationProgressForTraveller(traveller, { qualifyThreshold = 50 } = {}) {
  const missing = [];
  for (const def of QUALIFICATION_FIELD_DEFS) {
    const val = traveller?.[def.field];
    if (def.key === "travelers") {
      const n = Number(val);
      if (!Number.isFinite(n) || n < 1) missing.push(def.label);
      continue;
    }
    if (def.key === "dates") {
      if (!val) missing.push(def.label);
      continue;
    }
    if (!String(val ?? "").trim()) missing.push(def.label);
  }
  const complete = QUALIFICATION_FIELD_DEFS.length - missing.length;
  const score = traveller?.score != null ? Number(traveller.score) : null;
  const scoreOk = score != null && score >= qualifyThreshold;
  return {
    complete,
    total: QUALIFICATION_FIELD_DEFS.length,
    missing,
    fieldsComplete: complete === QUALIFICATION_FIELD_DEFS.length,
    scoreOk,
    readyToHandoff: complete === QUALIFICATION_FIELD_DEFS.length && scoreOk,
    qualifyThreshold,
  };
}
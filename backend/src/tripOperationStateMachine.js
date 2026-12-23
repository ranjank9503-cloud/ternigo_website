/** Fulfillment pipeline — Phase 4 (C1–C7), decoupled from sales `deals`. */

export const TRIP_OPERATION_STATUSES = [
  "C1_HANDOVER",
  "C2_SUPPLIERS",
  "C3_DOCUMENTS",
  "C4_PRE_DEPARTURE",
  "C5_ON_TRIP",
  "C6_POST_TRIP",
  "C7_COMPLETE",
  "C_CANCELLED",
];

export const TERMINAL_TRIP_STATUSES = new Set(["C7_COMPLETE", "C_CANCELLED"]);

const TRANSITIONS = {
  C1_HANDOVER: ["C2_SUPPLIERS", "C_CANCELLED"],
  C2_SUPPLIERS: ["C3_DOCUMENTS", "C_CANCELLED"],
  C3_DOCUMENTS: ["C4_PRE_DEPARTURE", "C_CANCELLED"],
  C4_PRE_DEPARTURE: ["C5_ON_TRIP", "C_CANCELLED"],
  C5_ON_TRIP: ["C6_POST_TRIP", "C_CANCELLED"],
  C6_POST_TRIP: ["C7_COMPLETE", "C_CANCELLED"],
  C7_COMPLETE: [],
  C_CANCELLED: [],
};

export function getAllowedTripTransitions(status) {
  const key = String(status ?? "").trim();
  if (!TRIP_OPERATION_STATUSES.includes(key)) return [];
  return TRANSITIONS[key] ?? [];
}

export function isTerminalTripStatus(status) {
  return TERMINAL_TRIP_STATUSES.has(status);
}

export function validateTripTransition({ fromStatus, toStatus }) {
  const from = String(fromStatus ?? "").trim();
  const to = String(toStatus ?? "").trim();
  if (!TRIP_OPERATION_STATUSES.includes(to)) {
    return { error: "Invalid target status.", status: 400 };
  }
  if (from === to) {
    return { error: "Status is unchanged.", status: 400 };
  }
  if (isTerminalTripStatus(from)) {
    return { error: "Trip operation is closed.", status: 400 };
  }
  const allowed = getAllowedTripTransitions(from);
  if (!allowed.includes(to)) {
    return { error: `Cannot move from ${from} to ${to}.`, status: 400 };
  }
  return {};
}

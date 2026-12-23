/** Lead pipeline (sales) — PRD L1–L9 + ON_HOLD */

export const DEAL_STATUSES = [
  "NEW_INGESTED",
  "DISCOVERY_PENDING",
  "QUOTE_IN_PROGRESS",
  "PROPOSAL_SENT",
  "REVISION_REQUESTED",
  "TRIP_DEFERRED",
  "PAYMENT_PENDING",
  "ON_HOLD",
  "CLOSED_WON",
  "CLOSED_LOST",
];

export const TERMINAL_DEAL_STATUSES = new Set(["CLOSED_WON", "CLOSED_LOST"]);

export const LOSS_REASONS = [
  "PRICE_TOO_HIGH",
  "COMPETITOR_BOOKED",
  "TRIP_CANCELLED",
  "UNRESPONSIVE_GHOSTED",
  "INVALID_LEAD",
  "OTHER",
];

const TRANSITIONS = {
  NEW_INGESTED: ["DISCOVERY_PENDING", "ON_HOLD", "CLOSED_LOST"],
  DISCOVERY_PENDING: ["QUOTE_IN_PROGRESS", "ON_HOLD", "TRIP_DEFERRED", "CLOSED_LOST"],
  QUOTE_IN_PROGRESS: ["PROPOSAL_SENT", "ON_HOLD", "TRIP_DEFERRED", "CLOSED_LOST"],
  PROPOSAL_SENT: [
    "REVISION_REQUESTED",
    "PAYMENT_PENDING",
    "ON_HOLD",
    "TRIP_DEFERRED",
    "CLOSED_LOST",
  ],
  REVISION_REQUESTED: ["QUOTE_IN_PROGRESS", "PROPOSAL_SENT", "ON_HOLD", "CLOSED_LOST"],
  TRIP_DEFERRED: ["DISCOVERY_PENDING", "ON_HOLD", "CLOSED_LOST"],
  PAYMENT_PENDING: ["CLOSED_WON", "CLOSED_LOST"],
  ON_HOLD: ["DISCOVERY_PENDING", "CLOSED_LOST"],
  CLOSED_WON: [],
  CLOSED_LOST: [],
};

export function getAllowedTransitions(status) {
  const key = String(status ?? "").trim();
  if (!DEAL_STATUSES.includes(key)) return [];
  return TRANSITIONS[key] ?? [];
}

export function isTerminalStatus(status) {
  return TERMINAL_DEAL_STATUSES.has(status);
}

export function statusRequiresFollowUp(status) {
  return DEAL_STATUSES.includes(status) && !isTerminalStatus(status) && status !== "ON_HOLD";
}

export function validateDealTransition({ fromStatus, toStatus, body, now = new Date() }) {
  const from = String(fromStatus ?? "").trim();
  const to = String(toStatus ?? "").trim();

  if (!DEAL_STATUSES.includes(to)) {
    return { error: "Invalid target status.", status: 400 };
  }
  if (from === to) {
    return { error: "Status is unchanged.", status: 400 };
  }
  if (isTerminalStatus(from)) {
    return { error: "Deal is closed.", status: 400 };
  }
  const allowed = getAllowedTransitions(from);
  if (!allowed.includes(to)) {
    return { error: `Cannot move from ${from} to ${to}.`, status: 400 };
  }

  if (to === "CLOSED_LOST") {
    const lossReason = String(body.lossReason ?? "").trim();
    if (!LOSS_REASONS.includes(lossReason)) {
      return { error: "lossReason is required for CLOSED_LOST.", status: 400 };
    }
    return { lossReason };
  }

  if (to === "ON_HOLD") {
    const snoozeNote = String(body.snoozeNote ?? "").trim();
    const wakeUpDate = body.wakeUpDate ? new Date(body.wakeUpDate) : null;
    if (!snoozeNote) {
      return { error: "snoozeNote is required for ON_HOLD.", status: 400 };
    }
    if (!wakeUpDate || Number.isNaN(wakeUpDate.getTime())) {
      return { error: "wakeUpDate is required for ON_HOLD.", status: 400 };
    }
    if (wakeUpDate.getTime() <= now.getTime()) {
      return { error: "wakeUpDate must be in the future.", status: 400 };
    }
    return { snoozeNote, wakeUpDate: wakeUpDate.toISOString() };
  }

  if (to === "CLOSED_WON") {
    return {};
  }

  const nextFollowUpAt = body.nextFollowUpAt ? new Date(body.nextFollowUpAt) : null;
  if (!nextFollowUpAt || Number.isNaN(nextFollowUpAt.getTime())) {
    return { error: "nextFollowUpAt is required for active pipeline stages.", status: 400 };
  }
  if (nextFollowUpAt.getTime() <= now.getTime()) {
    return { error: "nextFollowUpAt must be in the future.", status: 400 };
  }
  return { nextFollowUpAt: nextFollowUpAt.toISOString() };
}

export function validateActiveDealFollowUp(deal, now = new Date()) {
  if (!deal || isTerminalStatus(deal.status)) return null;
  if (deal.status === "ON_HOLD") {
    if (!deal.wakeUpDate) {
      return { error: "ON_HOLD deals require wakeUpDate.", status: 400 };
    }
    return null;
  }
  if (!deal.nextFollowUpAt) {
    return { error: "Active deals require nextFollowUpAt.", status: 400 };
  }
  const at = new Date(deal.nextFollowUpAt);
  if (Number.isNaN(at.getTime())) {
    return { error: "Invalid nextFollowUpAt.", status: 400 };
  }
  if (at.getTime() <= now.getTime()) {
    return { error: "nextFollowUpAt must be in the future.", status: 400 };
  }
  return null;
}

/** Map legacy crm_requests.status → deal pipeline */
export const CRM_REQUEST_TO_DEAL_STATUS = {
  fresh: "NEW_INGESTED",
  follow_up: "DISCOVERY_PENDING",
  unreachable: "DISCOVERY_PENDING",
  taken_requirement: "QUOTE_IN_PROGRESS",
  quotation_pending: "QUOTE_IN_PROGRESS",
  itinerary_sent: "PROPOSAL_SENT",
  itinerary_accepted: "PAYMENT_PENDING",
  request_booking: "PAYMENT_PENDING",
  awaiting_payment: "PAYMENT_PENDING",
  token_paid: "PAYMENT_PENDING",
  payment_collection: "PAYMENT_PENDING",
  payment_complete: "CLOSED_WON",
  on_trip: "CLOSED_WON",
  trip_complete: "CLOSED_WON",
  trip_deferred: "TRIP_DEFERRED",
  trip_cancelled: "CLOSED_LOST",
  invalid: "CLOSED_LOST",
  lost: "CLOSED_LOST",
};

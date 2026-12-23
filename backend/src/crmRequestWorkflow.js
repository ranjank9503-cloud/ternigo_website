/** CRM request lifecycle — mirrors ops flowchart (status + allowed manual actions). */

export const CRM_REQUEST_STATUSES = [
  "fresh",
  "follow_up",
  "unreachable",
  "taken_requirement",
  "quotation_pending",
  "itinerary_sent",
  "itinerary_accepted",
  "request_booking",
  "awaiting_payment",
  "token_paid",
  "payment_collection",
  "payment_complete",
  "on_trip",
  "trip_complete",
  "trip_deferred",
  "trip_cancelled",
  "invalid",
  "lost",
];

export const TERMINAL_STATUSES = new Set([
  "invalid",
  "lost",
  "trip_cancelled",
  "trip_complete",
]);

export const INVALID_REASONS = [
  "invalid_phone",
  "low_budget",
  "browsing",
  "affiliate",
  "not_responsive",
  "other",
];

export const LOST_REASONS = [
  "booked_elsewhere",
  "budget_fit",
  "high_price",
  "quote_unavailable",
  "availability",
  "no_follow_up",
  "unreachable_escalation",
  "other",
];

/** Manual action id → resulting status */
export const CRM_ACTION_TARGETS = {
  take_requirement: "taken_requirement",
  follow_up: "follow_up",
  unreachable: "unreachable",
  mark_invalid: "invalid",
  ask_quotation: "quotation_pending",
  send_itinerary: "itinerary_sent",
  mark_itinerary_accepted: "itinerary_accepted",
  request_booking: "request_booking",
  send_payment_link: "awaiting_payment",
  mark_token_paid: "token_paid",
  request_payment: "payment_collection",
  mark_payment_complete: "payment_complete",
  mark_on_trip: "on_trip",
  mark_trip_complete: "trip_complete",
  trip_deferred: "trip_deferred",
  trip_cancelled: "trip_cancelled",
  mark_lost: "lost",
  reopen: "fresh",
};

const ACTIONS_BY_STATUS = {
  fresh: ["take_requirement", "unreachable", "follow_up", "mark_invalid"],
  follow_up: ["take_requirement", "unreachable", "follow_up", "mark_invalid"],
  unreachable: ["take_requirement", "follow_up", "mark_lost", "mark_invalid"],
  taken_requirement: [
    "send_itinerary",
    "ask_quotation",
    "mark_lost",
    "unreachable",
    "follow_up",
    "trip_deferred",
  ],
  quotation_pending: [
    "send_itinerary",
    "ask_quotation",
    "mark_lost",
    "unreachable",
    "follow_up",
    "trip_deferred",
  ],
  itinerary_sent: [
    "send_itinerary",
    "mark_itinerary_accepted",
    "mark_lost",
    "unreachable",
    "follow_up",
    "trip_deferred",
  ],
  itinerary_accepted: [
    "send_payment_link",
    "request_booking",
    "send_itinerary",
    "mark_lost",
    "unreachable",
    "follow_up",
    "trip_deferred",
  ],
  request_booking: [
    "send_payment_link",
    "mark_lost",
    "unreachable",
    "follow_up",
    "trip_deferred",
  ],
  awaiting_payment: [
    "mark_token_paid",
    "request_payment",
    "mark_lost",
    "unreachable",
    "follow_up",
    "trip_deferred",
  ],
  token_paid: ["request_payment", "unreachable", "follow_up", "trip_cancelled"],
  payment_collection: ["mark_payment_complete", "request_payment", "unreachable", "follow_up"],
  payment_complete: ["mark_on_trip", "unreachable", "follow_up"],
  on_trip: ["mark_trip_complete", "trip_cancelled", "unreachable", "follow_up"],
  trip_deferred: ["follow_up", "take_requirement", "mark_lost", "mark_invalid", "reopen"],
  trip_complete: [],
  trip_cancelled: [],
  invalid: [],
  lost: [],
};

export function getAllowedActions(status) {
  const key = String(status ?? "").trim();
  if (!CRM_REQUEST_STATUSES.includes(key)) {
    return [];
  }
  return ACTIONS_BY_STATUS[key] ?? [];
}

export function actionRequiresReason(action) {
  return action === "mark_invalid" || action === "mark_lost";
}

export function validateAction(status, action) {
  const allowed = getAllowedActions(status);
  if (!allowed.includes(action)) {
    return { error: `Action "${action}" is not allowed from status "${status}".`, status: 400 };
  }
  if (!CRM_ACTION_TARGETS[action]) {
    return { error: "Unknown action.", status: 400 };
  }
  return { toStatus: CRM_ACTION_TARGETS[action] };
}

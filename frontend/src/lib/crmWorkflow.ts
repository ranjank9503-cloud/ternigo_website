export const CRM_STATUS_LABELS: Record<string, string> = {
  fresh: "Fresh",
  follow_up: "Follow up",
  unreachable: "Unreachable",
  taken_requirement: "Taken requirement",
  quotation_pending: "Quotation pending",
  itinerary_sent: "Itinerary sent",
  itinerary_accepted: "Itinerary accepted",
  request_booking: "Request booking",
  awaiting_payment: "Awaiting payment",
  token_paid: "Token paid",
  payment_collection: "Payment collection",
  payment_complete: "Payment complete",
  on_trip: "On trip",
  trip_complete: "Trip complete",
  trip_deferred: "Trip deferred",
  trip_cancelled: "Trip cancelled",
  invalid: "Invalid",
  lost: "Lost",
};

export const CRM_ACTION_LABELS: Record<string, string> = {
  take_requirement: "Take requirement",
  follow_up: "Schedule follow-up",
  unreachable: "Mark unreachable",
  mark_invalid: "Mark as invalid",
  ask_quotation: "Ask quotation",
  send_itinerary: "Sent itinerary",
  mark_itinerary_accepted: "Itinerary accepted",
  request_booking: "Request booking",
  send_payment_link: "Send payment link",
  mark_token_paid: "Token paid",
  request_payment: "Request payment",
  mark_payment_complete: "Payment complete",
  mark_on_trip: "On trip",
  mark_trip_complete: "Trip complete",
  trip_deferred: "Trip deferred",
  trip_cancelled: "Trip cancelled",
  mark_lost: "Mark as lost",
  reopen: "Reopen as fresh",
};

export const INVALID_REASON_LABELS: Record<string, string> = {
  invalid_phone: "Invalid / wrong phone",
  low_budget: "Low budget",
  browsing: "Just browsing / curiosity",
  affiliate: "Requested for affiliate",
  not_responsive: "Not responsive (multiple attempts)",
  other: "Other",
};

export const LOST_REASON_LABELS: Record<string, string> = {
  booked_elsewhere: "Booked with others",
  budget_fit: "Low budget / budget fit",
  high_price: "High price",
  quote_unavailable: "Quote not available",
  availability: "Availability issue",
  no_follow_up: "No timely follow-up",
  unreachable_escalation: "Unreachable (3 days / 2 tries)",
  other: "Other",
};

export function crmStatusBadgeClass(status: string): string {
  if (status === "fresh") return "bg-teal-100 text-teal-900";
  if (status === "follow_up" || status === "unreachable") return "bg-amber-100 text-amber-900";
  if (status === "invalid" || status === "lost" || status === "trip_cancelled") {
    return "bg-rose-100 text-rose-900";
  }
  if (status === "trip_complete" || status === "payment_complete") {
    return "bg-emerald-100 text-emerald-900";
  }
  return "bg-sky-100 text-sky-900";
}

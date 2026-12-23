/** Post-sales ops pipeline (token → booking → voucher → installments). */

export const OPS_PIPELINE_STATUSES = [
  "ITINERARY_ACCEPTED",
  "TOKEN_COLLECTION",
  "TOKEN_PAID",
  "BOOKING_REQUESTED",
  "BOOKING_ACCEPTED",
  "BOOKING_CONFIRMED",
  "VOUCHER_PENDING",
  "VOUCHER_GENERATED",
  "PAYMENT_COMPLETE",
  "ON_TRIP",
  "TRIP_COMPLETE",
  "CANCELLED",
];

export const OPS_TASK_TYPES = {
  accept_booking: "Accept booking request",
  enter_voucher_details: "Enter voucher details",
  generate_voucher: "Generate voucher (LP booking)",
  collect_installment: "Collect installment payment",
  flight_booking: "Flight booking request",
  extra_services: "Extra services request",
};

export const OPS_PAYMENT_METHODS = [
  "payment_gateway",
  "smart_collect",
  "virtual_account",
  "cash",
  "dd",
  "cheque",
  "other",
];

export const AUTO_PAYMENT_METHODS = new Set([
  "payment_gateway",
  "smart_collect",
  "virtual_account",
]);

/** Allowed manual ops actions from each pipeline status (token collection is sales-only in Request management). */
export const OPS_ACTIONS_BY_STATUS = {
  ITINERARY_ACCEPTED: ["request_booking", "request_flight", "request_extra_services"],
  TOKEN_COLLECTION: ["request_booking"],
  TOKEN_PAID: ["request_booking", "enter_voucher_details", "add_installment"],
  BOOKING_REQUESTED: ["accept_booking", "reject_booking"],
  BOOKING_ACCEPTED: ["confirm_booking"],
  BOOKING_CONFIRMED: ["request_voucher_generation", "record_full_payment"],
  VOUCHER_PENDING: ["mark_voucher_generated", "enter_voucher_details"],
  VOUCHER_GENERATED: ["mark_on_trip"],
  PAYMENT_COMPLETE: ["request_voucher_generation", "mark_voucher_generated", "mark_on_trip"],
  ON_TRIP: ["mark_trip_complete"],
  TRIP_COMPLETE: [],
  CANCELLED: [],
};

export function getOpsActionsForStatus(status) {
  const key = String(status ?? "").trim();
  return OPS_ACTIONS_BY_STATUS[key] ?? [];
}

export function opsPipelineLabel(status) {
  const labels = {
    ITINERARY_ACCEPTED: "Itinerary accepted",
    TOKEN_COLLECTION: "Awaiting sales token",
    TOKEN_PAID: "Token paid",
    BOOKING_REQUESTED: "Booking requested",
    BOOKING_ACCEPTED: "Booking accepted",
    BOOKING_CONFIRMED: "Booking confirmed",
    VOUCHER_PENDING: "Voucher generation pending",
    VOUCHER_GENERATED: "Voucher generated",
    PAYMENT_COMPLETE: "Payment completed",
    ON_TRIP: "On trip",
    TRIP_COMPLETE: "Trip complete",
    CANCELLED: "Cancelled",
  };
  return labels[status] ?? status;
}

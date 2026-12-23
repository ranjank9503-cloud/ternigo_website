export const OPS_PIPELINE_LABELS: Record<string, string> = {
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

export const OPS_ACTION_LABELS: Record<string, string> = {
  start_token_collection: "Start token collection",
  record_token_paid: "Record token / first payment",
  request_booking: "Request booking",
  accept_booking: "Accept booking",
  reject_booking: "Reject booking",
  confirm_booking: "Confirm booking",
  request_voucher_generation: "Request voucher generation",
  enter_voucher_details: "Voucher details entered",
  mark_voucher_generated: "Mark voucher generated",
  record_full_payment: "Record full payment",
  request_flight: "Request flight booking",
  request_extra_services: "Request extra services",
  mark_on_trip: "Mark on trip",
  mark_trip_complete: "Mark trip complete",
};

export const OPS_PAYMENT_METHOD_LABELS: Record<string, string> = {
  payment_gateway: "Payment gateway (auto)",
  smart_collect: "Smart collect (auto)",
  virtual_account: "Virtual account (auto)",
  cash: "Cash (manual)",
  dd: "DD (manual)",
  cheque: "Cheque (manual)",
  other: "Other (manual)",
};

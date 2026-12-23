import type { AccountTripPhase } from "@/lib/authApi";

export const TRAVELER_SUPPORT_EMAIL = "support@teringo.in";

export const TRAVELER_JOURNEY_STEPS = [
  {
    title: "Submitted",
    description: "We received your itinerary and contact details.",
  },
  {
    title: "Checking availability",
    description: "We verify hotels, flights, and add-ons for your dates.",
  },
  {
    title: "Quote & payment",
    description: "You get a revised quote or secure payment link by email or WhatsApp.",
  },
  {
    title: "Trip confirmed",
    description: "Your trip is booked — final plan and vouchers follow.",
  },
] as const;

/** Index of the step currently in progress (0–3). Past steps are treated as complete. */
export function getTravelerJourneyActiveStep(input: {
  phase?: AccountTripPhase | "cancelled";
  dealStatus?: string | null;
  bookingStatus?: string;
}): number {
  const phase = input.phase;
  const deal = String(input.dealStatus ?? "").trim();
  const bookingStatus = String(input.bookingStatus ?? "").trim();

  if (phase === "cancelled" || deal === "CLOSED_LOST") return 0;
  if (phase === "completed" || phase === "confirmed" || deal === "CLOSED_WON") {
    return TRAVELER_JOURNEY_STEPS.length;
  }
  if (deal === "PAYMENT_PENDING" || deal === "PROPOSAL_SENT") return 2;
  if (
    deal === "DISCOVERY_PENDING" ||
    deal === "QUOTE_IN_PROGRESS" ||
    deal === "REVISION_REQUESTED" ||
    deal === "NEW_INGESTED"
  ) {
    return 1;
  }
  if (bookingStatus === "contacted") return 1;
  return 0;
}

export function travelerStatusBadgeClass(phase: AccountTripPhase | "cancelled"): string {
  if (phase === "completed") return "bg-slate-100 text-slate-600";
  if (phase === "confirmed") return "bg-emerald-50 text-emerald-800";
  if (phase === "cancelled") return "bg-red-50 text-red-700";
  if (phase === "planning") return "bg-sky-50 text-sky-900";
  return "bg-amber-50 text-amber-900";
}

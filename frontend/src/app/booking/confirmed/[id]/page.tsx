import Link from "next/link";
import { notFound } from "next/navigation";
import BookingConfirmedDetails from "@/components/booking/BookingConfirmedDetails";
import BookingJourneyTimeline from "@/components/booking/BookingJourneyTimeline";
import DownloadItineraryPdfButton from "@/components/booking/DownloadItineraryPdfButton";
import ItineraryTripSummaryStrip from "@/components/booking/ItineraryTripSummaryStrip";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import { EMPTY_SITE_CATALOG, fetchBooking, fetchCatalog } from "@/lib/api";
import { formatTripDateRange } from "@/lib/itineraryDates";
import { buildItineraryTripSummary } from "@/lib/itineraryTripSummary";
import { formatInr } from "@/lib/pricing";
import { TRAVELER_SUPPORT_EMAIL } from "@/lib/travelerTripJourney";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ shared?: string }>;
};

export default async function BookingConfirmedPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const { shared } = await searchParams;
  const fromSharedConfirm = shared === "1";

  let booking;
  try {
    booking = await fetchBooking(id);
  } catch {
    notFound();
  }

  const catalog = await fetchCatalog().catch(() => EMPTY_SITE_CATALOG);

  const requestCount = booking.days.reduce(
    (sum, day) => sum + day.customRequests.length,
    0,
  );
  const tripRange = booking.startDate
    ? formatTripDateRange(booking.startDate, booking.days.length)
    : null;
  const estimatedTotal =
    booking.estimatedTotal ??
    booking.itineraryMeta?.estimatedTotal ??
    null;

  const segments = booking.segments ?? booking.itineraryMeta?.segments ?? [];
  const route = booking.route ?? booking.itineraryMeta?.route ?? [];
  const packagePrice = booking.packagePrice ?? booking.itineraryMeta?.packagePrice;
  const tripSummary = buildItineraryTripSummary(
    booking.days,
    segments,
    route,
    packagePrice,
  );

  return (
    <>
      <SiteHeader variant="light" />
      <main className="relative min-h-screen overflow-hidden bg-arctic pt-28 pb-20">
        <div className="pointer-events-none absolute top-32 right-10 h-40 w-40 rounded-full bg-emerald-400/10 blur-3xl motion-safe:animate-pulse-soft" />
        <div className="relative mx-auto max-w-2xl px-6 text-center">
          <span className="motion-safe:animate-scale-in mb-4 inline-block rounded-full bg-emerald-500/10 px-4 py-1.5 text-xs font-semibold text-emerald-600">
            {fromSharedConfirm ? "Itinerary confirmed" : "Booking request received"}
          </span>
          <h1 className="mb-4 text-3xl font-bold text-ocean">
            {fromSharedConfirm ? "Thank you — we've got your trip" : "You're on your way"}
          </h1>
          <p className="mb-2 text-slate-600">
            Reference <span className="font-mono text-sm text-ocean">{booking.id}</span>
          </p>
          {tripRange && (
            <p className="mb-6 text-sm font-semibold text-sky-blue">{tripRange}</p>
          )}
          <p className="mb-8 text-slate-600">
            {fromSharedConfirm
              ? `Your ${booking.days.length}-day ${booking.destinationName} itinerary is saved to your account. Track status anytime under My account — we’ll confirm availability and next steps at ${booking.contact.email}.`
              : `We’re checking hotels and flights for your ${booking.days.length}-day ${booking.destinationName} plan${
                  requestCount > 0
                    ? ` (including ${requestCount} custom request${requestCount === 1 ? "" : "s"})`
                    : ""
                }. You’ll hear from us at ${booking.contact.email}${
                  booking.contact.phone?.trim()
                    ? ` and on WhatsApp at ${booking.contact.phone.trim()}`
                    : ""
                } — usually within one business day.`}
          </p>

          {estimatedTotal != null && estimatedTotal > 0 ? (
            <p className="mb-6 text-sm font-semibold text-ocean">
              Estimated total we received: {formatInr(estimatedTotal)}
              <span className="mt-1 block text-xs font-normal text-slate-500">
                Final amount may change after availability check.
              </span>
            </p>
          ) : null}

          <BookingJourneyTimeline activeStep={0} className="mb-8 text-left" />

          {tripSummary.tripTotal > 0 || tripSummary.dayCount > 0 ? (
            <div className="mb-8 text-left">
              <ItineraryTripSummaryStrip
                summary={tripSummary}
                travelers={booking.travelers}
                showTotal={tripSummary.tripTotal > 0}
                showTravelers
              />
            </div>
          ) : null}

          <p className="mb-8 rounded-xl border border-slate-100 bg-white px-4 py-3 text-left text-sm text-slate-600">
            Questions? Email{" "}
            <a
              href={`mailto:${TRAVELER_SUPPORT_EMAIL}`}
              className="font-semibold text-coral hover:underline"
            >
              {TRAVELER_SUPPORT_EMAIL}
            </a>{" "}
            and quote reference{" "}
            <span className="font-mono text-ocean">{booking.id}</span>.
          </p>

          <BookingConfirmedDetails booking={booking} />

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <DownloadItineraryPdfButton mode="booking" bookingId={booking.id} />
            <Link
              href="/account"
              className="rounded-xl bg-coral px-6 py-3 text-sm font-semibold text-white hover:bg-coral-hover"
            >
              Track in my account
            </Link>
            <Link
              href="/destinations"
              className="rounded-xl border border-slate-200 px-6 py-3 text-sm font-semibold text-ocean hover:bg-white"
            >
              Explore more packages
            </Link>
            {!fromSharedConfirm ? (
              <Link
                href="/"
                className="rounded-xl border border-slate-200 px-6 py-3 text-sm font-semibold text-ocean hover:bg-white"
              >
                Back to home
              </Link>
            ) : null}
          </div>
        </div>
      </main>
      <SiteFooter destinations={catalog.inquiryDestinations} />
    </>
  );
}

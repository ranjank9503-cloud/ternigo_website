import { notFound } from "next/navigation";
import DownloadItineraryPdfButton from "@/components/booking/DownloadItineraryPdfButton";
import ItineraryPdfReadyMarker from "@/components/booking/ItineraryPdfReadyMarker";
import SharedItineraryView from "@/components/booking/SharedItineraryView";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import { EMPTY_SITE_CATALOG, fetchCatalog, fetchPropertiesForDestination, fetchSharedBooking } from "@/lib/api";
import { formatTripDateRange } from "@/lib/itineraryDates";
import { enrichPropertyRefsForItinerary } from "@/lib/itineraryPropertyEnrichment";

type PageProps = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ print?: string }>;
};

/** Presigned S3 URLs expire — never cache this HTML at the CDN. */
export const dynamic = "force-dynamic";

export default async function SharedItineraryPage({ params, searchParams }: PageProps) {
  const { token } = await params;
  const { print } = await searchParams;
  const printMode = print === "1";

  let booking;
  try {
    booking = await fetchSharedBooking(token);
  } catch {
    notFound();
  }

  const catalog = await fetchCatalog().catch(() => EMPTY_SITE_CATALOG);
  const properties = booking.destinationSlug
    ? await fetchPropertiesForDestination(booking.destinationSlug, { noStore: true }).catch(
        () => [],
      )
    : [];
  const propertyRefs = await enrichPropertyRefsForItinerary(properties, booking.days);

  const tripRange = booking.startDate
    ? formatTripDateRange(booking.startDate, booking.days.length)
    : null;

  const segments = booking.segments ?? booking.itineraryMeta?.segments ?? [];
  const route = booking.route ?? booking.itineraryMeta?.route ?? [];
  const tripIncludes = booking.tripIncludes ?? booking.itineraryMeta?.tripIncludes ?? "";
  const tripExcludes = booking.tripExcludes ?? booking.itineraryMeta?.tripExcludes ?? "";
  const tripNotes = booking.tripNotes ?? booking.itineraryMeta?.tripNotes ?? "";
  const packagePrice =
    booking.packagePrice ?? booking.itineraryMeta?.packagePrice;
  const quotedTotal =
    booking.estimatedTotal ?? booking.itineraryMeta?.estimatedTotal;

  return (
    <>
      {printMode ? <ItineraryPdfReadyMarker /> : null}
      {!printMode ? <SiteHeader variant="light" /> : null}
      <main
        className={`relative min-h-screen overflow-hidden ${printMode ? "bg-white pb-8 pt-4" : "bg-cream pb-20 pt-28"}`}
        data-itinerary-root
        data-itinerary-pdf-print={printMode ? "1" : undefined}
      >
        <div className={`relative mx-auto px-6 ${printMode ? "max-w-3xl" : "max-w-7xl"}`}>
          {printMode ? (
            <div className="mb-6 flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/ternigo-logo-full-transparent.png"
                alt="Ternigo"
                className="h-9 w-auto"
              />
              <p className="text-right text-[10px] leading-snug text-slate-500">
                Trip reference
                <br />
                <span className="font-mono text-slate-700">{booking.id.slice(0, 8)}</span>
              </p>
            </div>
          ) : null}
          <div className={`mb-8 ${printMode ? "text-left" : "text-center"}`}>
            {!printMode ? (
              <span className="mb-3 inline-block rounded-full bg-sky-blue/10 px-4 py-1.5 text-xs font-semibold text-sky-blue">
                Your finalized itinerary
              </span>
            ) : null}
            <h1
              className={`font-bold text-ocean ${printMode ? "text-2xl" : "text-3xl"}`}
            >
              {booking.destinationName}
            </h1>
            <p className={`mt-2 text-slate-600 ${printMode ? "text-sm" : ""}`}>
              Prepared for {booking.contact.fullName}
              {tripRange ? ` · ${tripRange}` : ""}
              {printMode && booking.travelers
                ? ` · ${booking.travelers} traveller${booking.travelers === 1 ? "" : "s"}`
                : ""}
            </p>
            {!printMode ? (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <DownloadItineraryPdfButton mode="shared" shareToken={token} />
              </div>
            ) : null}
          </div>
          <SharedItineraryView
            shareToken={token}
            status={booking.status}
            contact={booking.contact}
            days={booking.days}
            segments={segments}
            route={route}
            tripIncludes={tripIncludes}
            tripExcludes={tripExcludes}
            tripNotes={tripNotes}
            packagePrice={packagePrice}
            quotedTotal={quotedTotal}
            travelers={booking.travelers}
            durationLabel={booking.duration}
            propertyRefs={propertyRefs}
            pdfPrintMode={printMode}
          />
        </div>
      </main>
      {!printMode ? <SiteFooter destinations={catalog.inquiryDestinations} /> : null}
    </>
  );
}

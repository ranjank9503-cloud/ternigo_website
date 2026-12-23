"use client";

import ItineraryDetailView from "@/components/booking/ItineraryDetailView";
import DownloadItineraryPdfButton from "@/components/booking/DownloadItineraryPdfButton";
import { fetchAdminBooking, type AdminBookingRecord } from "@/lib/adminApi";
import type { ItineraryDay } from "@/lib/api";
import { fetchPropertiesForDestination } from "@/lib/api";
import { withItineraryDates } from "@/lib/itineraryDates";
import { enrichPropertyRefsForItinerary } from "@/lib/itineraryPropertyEnrichment";
import type { PropertyItineraryRef } from "@/lib/itineraryPropertyRefs";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

function AdminBookingPreviewContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const bookingId = decodeURIComponent(String(params.id ?? ""));
  const dealId = searchParams.get("dealId");
  const fromCrm = searchParams.get("from") === "crm" && dealId;

  const [booking, setBooking] = useState<AdminBookingRecord | null>(null);
  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [propertyRefs, setPropertyRefs] = useState<Record<string, PropertyItineraryRef>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAdminBooking(bookingId)
      .then(async (record) => {
        setBooking(record);
        const start = record.startDate ?? new Date().toISOString().slice(0, 10);
        const dated = withItineraryDates(record.days, start);
        setDays(dated);
        if (record.destinationSlug) {
          const properties = await fetchPropertiesForDestination(record.destinationSlug).catch(
            () => [],
          );
          setPropertyRefs(await enrichPropertyRefsForItinerary(properties, dated));
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [bookingId]);

  const backHref = fromCrm
    ? `/admin/crm/requests/${encodeURIComponent(dealId!)}`
    : `/admin/bookings/${encodeURIComponent(bookingId)}`;

  if (error) {
    return (
      <div className="min-h-screen bg-cream p-8">
        <p className="text-red-600">{error}</p>
        <Link href={backHref} className="mt-4 inline-block text-sm font-semibold text-sky-800">
          ← Back
        </Link>
      </div>
    );
  }

  if (!booking) {
    return <div className="min-h-screen bg-cream p-8 text-slate-500">Loading preview…</div>;
  }

  const segments = booking.segments ?? booking.itineraryMeta?.segments ?? [];
  const route = booking.route ?? booking.itineraryMeta?.route ?? [];
  const tripIncludes = booking.tripIncludes ?? booking.itineraryMeta?.tripIncludes ?? "";
  const tripExcludes = booking.tripExcludes ?? booking.itineraryMeta?.tripExcludes ?? "";
  const tripNotes = booking.tripNotes ?? booking.itineraryMeta?.tripNotes ?? "";

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="shrink-0 border-b border-stone-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold">
              Customer preview
            </p>
            <p className="truncate font-[family-name:var(--font-display)] text-lg font-semibold text-forest">
              {booking.destinationName} · {booking.contact.fullName}
            </p>
            <p className="text-xs text-stone-500">Read-only — as the traveller will see it.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <DownloadItineraryPdfButton
              mode="admin"
              bookingId={booking.id}
              className="[&_button]:border-ocean/30 [&_button]:text-ocean [&_button]:hover:bg-sky-50"
            />
            <Link
              href={`/admin/bookings/${booking.id}?from=crm&dealId=${encodeURIComponent(dealId ?? "")}`}
              className="rounded-xl border border-ocean/30 px-4 py-2 text-sm font-semibold text-ocean hover:bg-sky-50"
            >
              Edit itinerary
            </Link>
            <Link
              href={backHref}
              className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 shadow-sm hover:bg-stone-50"
            >
              Close preview
            </Link>
          </div>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
          <ItineraryDetailView
            days={days}
            segments={segments}
            route={route}
            tripIncludes={tripIncludes}
            tripExcludes={tripExcludes}
            tripNotes={tripNotes}
            packagePrice={booking.packagePrice ?? booking.itineraryMeta?.packagePrice}
            quotedTotal={booking.estimatedTotal ?? booking.itineraryMeta?.estimatedTotal}
            travelers={booking.travelers}
            durationLabel={booking.duration}
            propertyRefs={propertyRefs}
            editable={false}
            onChange={setDays}
          />
        </div>
      </div>
    </div>
  );
}

export default function AdminBookingPreviewPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-cream p-8 text-slate-500">Loading…</div>}>
      <AdminBookingPreviewContent />
    </Suspense>
  );
}

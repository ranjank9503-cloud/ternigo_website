"use client";

import AdminShell from "@/components/admin/AdminShell";
import AdminBookingPricingFields, {
  parseInrInput,
} from "@/components/admin/AdminBookingPricingFields";
import ItineraryDayEditor from "@/components/admin/ItineraryDayEditor";
import ItineraryTemplateMetaEditor from "@/components/admin/ItineraryTemplateMetaEditor";
import {
  customerItineraryShareUrl,
  fetchAdminBooking,
  fetchAdminCatalog,
  fetchAdminDestinationProfiles,
  fetchItineraryLibrary,
  finalizeAdminBookingShare,
  saveAdminBookingItinerary,
  type AdminBookingRecord,
  type ItineraryLibraryItem,
  type ItineraryTemplate,
  type ItineraryTemplateDay,
  type RawCatalog,
} from "@/lib/adminApi";
import type { ItineraryDay } from "@/lib/api";
import { adminBookingItineraryUpdateFromRecord } from "@/lib/adminBookingItinerary";
import {
  filterLibraryForDestination,
  resolveLibraryDestinationForBooking,
} from "@/lib/itineraryLibraryDestinations";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useEffect, useMemo, useState } from "react";

function bookingDaysToTemplate(days: ItineraryDay[]): ItineraryTemplateDay[] {
  return days.map((day) => ({
    title: day.title,
    summary: day.summary,
    segmentId: day.segmentId,
    image: day.image,
    gallery: day.gallery,
    activities: day.activities,
  }));
}

function templateToBookingDays(
  templateDays: ItineraryTemplateDay[],
  original: ItineraryDay[],
): ItineraryDay[] {
  return templateDays.map((day, index) => ({
    dayNumber: original[index]?.dayNumber ?? index + 1,
    date: original[index]?.date,
    title: day.title,
    summary: day.summary ?? "",
    segmentId: day.segmentId,
    image: day.image,
    gallery: day.gallery,
    activities: day.activities,
    customRequests: original[index]?.customRequests ?? [],
  }));
}

function AdminBookingItineraryPageContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const bookingId = decodeURIComponent(String(params.id ?? ""));
  const dealId = searchParams.get("dealId");
  const fromCrm = searchParams.get("from") === "crm" && dealId;
  const [booking, setBooking] = useState<AdminBookingRecord | null>(null);
  const [template, setTemplate] = useState<ItineraryTemplate>({
    days: [],
    segments: [],
    route: [],
    tripIncludes: "",
    tripExcludes: "",
    tripNotes: "",
  });
  const [library, setLibrary] = useState<ItineraryLibraryItem[]>([]);
  const [catalogPlaces, setCatalogPlaces] = useState<RawCatalog["places"]>([]);
  const [destinationSlugs, setDestinationSlugs] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [packagePriceInput, setPackagePriceInput] = useState("");
  const [estimatedTotalInput, setEstimatedTotalInput] = useState("");

  const libraryDestinationSlug = useMemo(() => {
    if (!booking) return "";
    return resolveLibraryDestinationForBooking(booking, catalogPlaces);
  }, [booking, catalogPlaces]);

  const scopedLibrary = useMemo(
    () => filterLibraryForDestination(library, libraryDestinationSlug, destinationSlugs),
    [library, libraryDestinationSlug, destinationSlugs],
  );

  useEffect(() => {
    Promise.all([
      fetchAdminBooking(bookingId),
      fetchItineraryLibrary(),
      fetchAdminCatalog(),
      fetchAdminDestinationProfiles(),
    ])
      .then(([record, lib, catalog, destinations]) => {
        setBooking(record);
        setCatalogPlaces(catalog.places ?? []);
        setDestinationSlugs(destinations.map((d) => d.slug));
        setTemplate({
          days: bookingDaysToTemplate(record.days),
          segments: record.segments ?? record.itineraryMeta?.segments ?? [],
          route: record.route ?? record.itineraryMeta?.route ?? [],
          tripIncludes: record.tripIncludes ?? record.itineraryMeta?.tripIncludes ?? "",
          tripExcludes: record.tripExcludes ?? record.itineraryMeta?.tripExcludes ?? "",
          tripNotes: record.tripNotes ?? record.itineraryMeta?.tripNotes ?? "",
        });
        setLibrary(lib.items);
        const pkg = record.packagePrice ?? record.itineraryMeta?.packagePrice;
        const est = record.estimatedTotal ?? record.itineraryMeta?.estimatedTotal;
        setPackagePriceInput(typeof pkg === "number" && pkg > 0 ? String(Math.round(pkg)) : "");
        setEstimatedTotalInput(typeof est === "number" && est > 0 ? String(Math.round(est)) : "");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [bookingId]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!booking) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const updated = await saveAdminBookingItinerary(
        booking.id,
        adminBookingItineraryUpdateFromRecord(booking, {
          days: templateToBookingDays(template.days, booking.days),
          segments: template.segments,
          route: template.route,
          tripIncludes: template.tripIncludes,
          tripExcludes: template.tripExcludes,
          tripNotes: template.tripNotes,
          packagePrice: parseInrInput(packagePriceInput),
          estimatedTotal: parseInrInput(estimatedTotalInput),
        }),
      );
      setBooking(updated);
      setTemplate({
        days: bookingDaysToTemplate(updated.days),
        segments: updated.segments ?? [],
        route: updated.route ?? [],
        tripIncludes: updated.tripIncludes ?? "",
        tripExcludes: updated.tripExcludes ?? "",
        tripNotes: updated.tripNotes ?? updated.itineraryMeta?.tripNotes ?? "",
      });
      const pkg = updated.packagePrice ?? updated.itineraryMeta?.packagePrice;
      const est = updated.estimatedTotal ?? updated.itineraryMeta?.estimatedTotal;
      setPackagePriceInput(typeof pkg === "number" && pkg > 0 ? String(Math.round(pkg)) : "");
      setEstimatedTotalInput(typeof est === "number" && est > 0 ? String(Math.round(est)) : "");
      setMessage("Itinerary saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function onCopyShareLink() {
    if (!booking) return;
    setCopying(true);
    setError("");
    setMessage("");
    try {
      let record = booking;
      if (!record.finalizedAt) {
        record = await finalizeAdminBookingShare(booking.id);
        setBooking(record);
      }
      if (!record.shareToken) {
        throw new Error("This booking has no share token.");
      }
      const url = customerItineraryShareUrl(record.shareToken);
      await navigator.clipboard.writeText(url);
      setMessage("Customer link copied. Send it to the traveler when ready.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not copy link.");
    } finally {
      setCopying(false);
    }
  }

  if (!booking && !error) {
    return (
      <AdminShell>
        <p className="text-slate-600">Loading booking…</p>
      </AdminShell>
    );
  }

  const title = booking
    ? `${booking.contact.fullName} · ${booking.destinationName}`
    : "Booking";

  return (
    <AdminShell>
      <div className="mx-auto max-w-6xl">
        {fromCrm ? (
          <Link
            href={`/admin/crm/requests/${encodeURIComponent(dealId)}`}
            className="text-sm font-semibold text-sky-blue hover:underline"
          >
            ← Back to deal
          </Link>
        ) : (
          <Link href="/admin/leads" className="text-sm font-semibold text-sky-blue hover:underline">
            ← Leads & requests
          </Link>
        )}
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-ocean">{title}</h2>
            {booking && (
              <p className="mt-1 text-sm text-slate-600">
                {booking.contact.phone} · {booking.contact.email}
                {booking.userId ? ` · user ${booking.userId.slice(0, 8)}…` : ""}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={copying || !booking?.shareToken}
              onClick={onCopyShareLink}
              className="rounded-lg bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-50"
            >
              {copying ? "Preparing…" : "Copy customer link"}
            </button>
          </div>
        </div>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {message && <p className="mt-4 text-sm text-emerald-700">{message}</p>}

        {booking && (
          <form onSubmit={onSave} className="mt-8 space-y-8">
            <AdminBookingPricingFields
              packagePrice={packagePriceInput}
              estimatedTotal={estimatedTotalInput}
              onPackagePriceChange={setPackagePriceInput}
              onEstimatedTotalChange={setEstimatedTotalInput}
            />
            <ItineraryTemplateMetaEditor template={template} onChange={setTemplate} />
            <ItineraryDayEditor
              days={template.days}
              onChange={(days) => setTemplate((t) => ({ ...t, days }))}
              library={scopedLibrary}
              libraryDestinationSlug={libraryDestinationSlug}
              segments={template.segments}
              heading="Customer itinerary (editable)"
              mediaSegment={`bookings/${booking.id}`}
            />
            {library.length === 0 ? (
              <p className="text-xs leading-relaxed text-amber-900">
                The itinerary library is empty on this API. Seed it from{" "}
                <Link href="/admin/library" className="font-semibold text-ocean underline-offset-2 hover:underline">
                  Admin → Itinerary library
                </Link>{" "}
                or run{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">backend/scripts/seed-itinerary-library-via-api.mjs</code>{" "}
                against production.
              </p>
            ) : scopedLibrary.length === 0 && libraryDestinationSlug ? (
              <p className="text-xs leading-relaxed text-amber-900">
                No library items tagged for destination{" "}
                <strong>{libraryDestinationSlug}</strong>. Add or edit items in{" "}
                <Link href="/admin/library" className="font-semibold text-ocean underline-offset-2 hover:underline">
                  Itinerary library
                </Link>{" "}
                and set each item&apos;s destination to match (booking package:{" "}
                <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">{booking.destinationSlug}</code>).
              </p>
            ) : null}
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-coral px-6 py-3 text-sm font-semibold text-white hover:bg-coral-hover disabled:opacity-70"
            >
              {saving ? "Saving…" : "Save itinerary"}
            </button>
          </form>
        )}
      </div>
    </AdminShell>
  );
}

export default function AdminBookingItineraryPage() {
  return (
    <Suspense fallback={<AdminShell><p className="text-slate-600">Loading…</p></AdminShell>}>
      <AdminBookingItineraryPageContent />
    </Suspense>
  );
}

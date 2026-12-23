"use client";

import ItineraryDetailView from "@/components/booking/ItineraryDetailView";
import type { CatalogPlace, ItineraryTemplate, PropertyProfile } from "@/lib/adminApi";
import type { ItineraryDay } from "@/lib/api";
import { todayIso, withItineraryDates } from "@/lib/itineraryDates";
import {
  resolveAdminPropertyItineraryRefs,
  resolveItineraryDaysMediaClient,
} from "@/lib/resolveItineraryMediaClient";
import { templateDaysToItineraryDays } from "@/lib/itineraryTemplate";
import type { PropertyItineraryRef } from "@/lib/itineraryPropertyRefs";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type Props = {
  open: boolean;
  onClose: () => void;
  template: ItineraryTemplate;
  durationLabel?: string;
  packagePrice?: number;
  packagePriceBasis?: CatalogPlace["packagePriceBasis"];
  tripTitle?: string;
  destinationSlug?: string;
  propertyProfiles?: PropertyProfile[];
};

export default function ItineraryCustomerPreviewModal({
  open,
  onClose,
  template,
  durationLabel,
  packagePrice,
  packagePriceBasis,
  tripTitle,
  destinationSlug,
  propertyProfiles = [],
}: Props) {
  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [propertyRefs, setPropertyRefs] = useState<Record<string, PropertyItineraryRef>>({});
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const startDate = todayIso();
    const baseDays = withItineraryDates(
      templateDaysToItineraryDays(template.days),
      startDate,
    );
    setMediaLoading(true);
    setMediaError("");

    const scopedProfiles = destinationSlug
      ? propertyProfiles.filter(
          (profile) =>
            profile.destinationSlug === destinationSlug ||
            profile.slug === destinationSlug,
        )
      : propertyProfiles;

    Promise.all([
      resolveItineraryDaysMediaClient(baseDays),
      resolveAdminPropertyItineraryRefs(scopedProfiles),
    ])
      .then(([resolvedDays, refs]) => {
        if (cancelled) return;
        setDays(resolvedDays);
        setPropertyRefs(refs);
      })
      .catch((err) => {
        if (cancelled) return;
        setDays(baseDays);
        setPropertyRefs({});
        setMediaError(err instanceof Error ? err.message : "Could not load images for preview.");
      })
      .finally(() => {
        if (!cancelled) setMediaLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, template, destinationSlug, propertyProfiles]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  const segments = template.segments ?? [];
  const route = template.route ?? [];
  const tripIncludes = template.tripIncludes ?? "";
  const tripExcludes = template.tripExcludes ?? "";
  const tripNotes = template.tripNotes ?? "";

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex flex-col bg-cream"
      role="dialog"
      aria-modal="true"
      aria-label="Customer itinerary preview"
    >
      <header className="shrink-0 border-b border-stone-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold">
              Customer preview
            </p>
            <p className="truncate font-[family-name:var(--font-display)] text-lg font-semibold text-forest">
              {tripTitle?.trim() || "Your package"}
            </p>
            <p className="text-xs text-stone-500">
              From your current edits — not saved or loaded from the server.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 shadow-sm hover:bg-stone-50"
          >
            Close preview
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="pointer-events-none absolute top-24 left-0 h-56 w-56 rounded-full bg-forest/5 blur-3xl" />
        <div className="pointer-events-none absolute right-0 bottom-20 h-64 w-64 rounded-full bg-gold/10 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
          {mediaLoading ? (
            <p className="mb-6 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-center text-sm text-stone-600">
              Loading photos for preview…
            </p>
          ) : null}
          {mediaError ? (
            <p className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {mediaError}
            </p>
          ) : null}
          {days.length === 0 ? (
            <p className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-stone-600">
              Add at least one day to preview the customer itinerary.
            </p>
          ) : (
            <ItineraryDetailView
              days={days}
              segments={segments}
              route={route}
              tripIncludes={tripIncludes}
              tripExcludes={tripExcludes}
              tripNotes={tripNotes}
              packagePrice={packagePrice}
              packagePriceBasis={packagePriceBasis}
              travelers={packagePriceBasis === "single" ? 1 : 2}
              durationLabel={durationLabel}
              propertyRefs={propertyRefs}
              onChange={setDays}
              editable
            />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

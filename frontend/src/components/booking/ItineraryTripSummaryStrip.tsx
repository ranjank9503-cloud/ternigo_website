"use client";

import type { ItineraryTripSummary } from "@/lib/itineraryTripSummary";
import type { PackagePriceBasis } from "@/lib/packageCatalogMeta";
import { packagePriceBasisShort } from "@/lib/packageCatalogMeta";
import { formatInr } from "@/lib/pricing";

type Props = {
  summary: ItineraryTripSummary;
  travelers: number;
  showTotal?: boolean;
  /** Off during booking customise step until trip party is confirmed. */
  showTravelers?: boolean;
  packagePriceBasis?: PackagePriceBasis;
  partyPricingConfirmed?: boolean;
  /** When set, the strip shows a fixed quote (not a live per-traveller calculation). */
  usingQuotedTotal?: boolean;
  pdfExportMode?: boolean;
};

export default function ItineraryTripSummaryStrip({
  summary,
  travelers,
  showTotal = true,
  showTravelers = false,
  packagePriceBasis,
  partyPricingConfirmed = true,
  usingQuotedTotal = false,
  pdfExportMode = false,
}: Props) {
  const perPersonQuote =
    !usingQuotedTotal &&
    packagePriceBasis === "single" &&
    !partyPricingConfirmed &&
    summary.tripTotal > 0;
  const cityLine =
    summary.cities.length > 0
      ? summary.cities.slice(0, 4).join(" → ") +
        (summary.cities.length > 4 ? ` +${summary.cities.length - 4}` : "")
      : null;
  const hotelLine =
    summary.hotelNames.length > 0
      ? summary.hotelNames.slice(0, 2).join(" · ") +
        (summary.hotelNames.length > 2 ? ` +${summary.hotelNames.length - 2} more` : "")
      : null;

  return (
    <div
      className={
        pdfExportMode
          ? "mb-6 rounded-2xl border border-slate-200 bg-white p-4"
          : "sticky top-20 z-10 -mx-1 mb-6 rounded-2xl border border-forest/15 bg-white/95 p-4 shadow-md shadow-stone-200/50 backdrop-blur-md sm:static sm:mx-0 sm:shadow-sm"
      }
    >
      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold">Trip at a glance</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-snug text-stone-700">
        <span>
          <strong className="font-semibold text-forest">{summary.dayCount}</strong> days ·{" "}
          <strong className="font-semibold text-forest">{summary.nightCount}</strong> nights
        </span>
        {showTravelers ? (
          <>
            <span className="text-stone-300" aria-hidden>
              ·
            </span>
            <span>
              <strong className="font-semibold text-forest">{travelers}</strong> traveller
              {travelers === 1 ? "" : "s"}
            </span>
          </>
        ) : null}
        {!pdfExportMode && summary.selectedUpgradeCount > 0 ? (
          <>
            {showTravelers ? (
              <span className="hidden text-stone-300 sm:inline" aria-hidden>
                ·
              </span>
            ) : (
              <span className="text-stone-300" aria-hidden>
                ·
              </span>
            )}
            <span className="w-full sm:w-auto">
              <strong className="font-semibold text-forest">{summary.selectedUpgradeCount}</strong>{" "}
              upgrade{summary.selectedUpgradeCount === 1 ? "" : "s"} selected
            </span>
          </>
        ) : null}
      </div>
      {cityLine ? (
        <p className="mt-2 flex flex-wrap items-baseline gap-x-1.5 text-xs leading-snug text-stone-600">
          <span className="shrink-0 font-semibold text-stone-700">Route:</span>
          <span>{cityLine}</span>
        </p>
      ) : null}
      {hotelLine ? (
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 text-xs leading-snug text-stone-600">
          <span className="shrink-0 font-semibold text-stone-700">Stays:</span>
          <span>{hotelLine}</span>
        </p>
      ) : null}
      {showTotal && summary.tripTotal > 0 ? (
        <p className="mt-3 flex flex-wrap items-baseline gap-x-1.5 border-t border-stone-100 pt-3">
          <span className="text-sm text-stone-600">
            {usingQuotedTotal
              ? "Quoted price"
              : perPersonQuote
                ? "From"
                : "Estimated total"}
          </span>
          <span className="font-sans text-[1.375rem] font-semibold leading-none tabular-nums text-forest">
            {formatInr(summary.tripTotal)}
          </span>
          {!usingQuotedTotal && perPersonQuote ? (
            <span className="ml-1 text-xs font-medium text-stone-500">
              {packagePriceBasisShort("single")}
            </span>
          ) : !usingQuotedTotal && packagePriceBasis ? (
            <span className="ml-1 text-xs text-stone-500">
              ({packagePriceBasisShort(packagePriceBasis)}
              {packagePriceBasis === "single" && travelers > 1
                ? ` · ${travelers} travellers`
                : null}
              )
            </span>
          ) : null}
          {!usingQuotedTotal && summary.addOnTotal > 0 ? (
            <span className="ml-1 text-xs text-stone-500">
              (includes {formatInr(summary.addOnTotal)} in upgrades)
            </span>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

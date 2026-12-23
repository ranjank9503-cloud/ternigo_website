import type { ItineraryDay, ItineraryRouteStop } from "@/lib/api";
import type { PackagePriceBasis } from "@/lib/packageCatalogMeta";
import { TRANSPORT_LABELS } from "@/lib/itineraryMeta";
import ItineraryPriceSummary from "@/components/booking/ItineraryPriceSummary";

type Props = {
  route: ItineraryRouteStop[];
  packagePrice?: number;
  quotedTotal?: number;
  days: ItineraryDay[];
  travelers: number;
  packagePriceBasis?: PackagePriceBasis;
  packageUnitPrice?: number;
  partyPricingConfirmed?: boolean;
  packagePriceIsPartyTotal?: boolean;
  quoteOnly?: boolean;
  hideRoute?: boolean;
  onContinue?: () => void;
  continueDisabled?: boolean;
  continueLabel?: string;
};

function transportEmoji(mode: ItineraryRouteStop["transportToNext"]) {
  if (mode === "flight") return "✈️";
  if (mode === "ferry" || mode === "boat") return "⛴️";
  if (mode === "train") return "🚆";
  if (mode === "car") return "🚐";
  return "→";
}

export default function ItineraryBookingSidebar({
  route,
  packagePrice,
  quotedTotal,
  days,
  travelers,
  packagePriceBasis,
  packageUnitPrice,
  partyPricingConfirmed,
  packagePriceIsPartyTotal,
  quoteOnly,
  hideRoute,
  onContinue,
  continueDisabled,
  continueLabel = "Review & book",
}: Props) {
  return (
    <div className="space-y-5 lg:sticky lg:top-28">
      {route.length > 0 && !hideRoute ? (
        <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm">
          <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-forest">
            Your route
          </h3>
          <ol className="relative mt-4 space-y-0">
            {route.map((stop, index) => (
              <li key={`${stop.label}-${index}`} className="relative pb-6 last:pb-0">
                {index < route.length - 1 ? (
                  <span
                    className="absolute left-[9px] top-5 h-[calc(100%-8px)] w-px bg-stone-300"
                    aria-hidden
                  />
                ) : null}
                <div className="flex gap-3">
                  <span
                    className="relative z-10 mt-0.5 h-[18px] w-[18px] shrink-0 rounded-full border-2 border-forest bg-white"
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-stone-800">{stop.label}</p>
                    {index < route.length - 1 && stop.transportLabel ? (
                      <p className="mt-1 text-xs text-stone-500">
                        {transportEmoji(stop.transportToNext)}{" "}
                        {stop.transportLabel}
                        {stop.transportToNext
                          ? ` · ${TRANSPORT_LABELS[stop.transportToNext]}`
                          : null}
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <ItineraryPriceSummary
        variant="sidebar"
        packagePrice={packagePrice}
        quotedTotal={quotedTotal}
        days={days}
        travelers={travelers}
        packagePriceBasis={packagePriceBasis}
        packageUnitPrice={packageUnitPrice}
        partyPricingConfirmed={partyPricingConfirmed}
        packagePriceIsPartyTotal={packagePriceIsPartyTotal}
        quoteOnly={quoteOnly}
        onContinue={onContinue}
        continueDisabled={continueDisabled}
        continueLabel={continueLabel}
      />
    </div>
  );
}

import type { ItineraryDay, ItineraryRouteStop, ItinerarySegment } from "@/lib/api";
import { isItineraryHotelActivity } from "@/lib/itineraryActivityKind";
import type { PackagePriceBasis } from "@/lib/packageCatalogMeta";
import { computeItineraryTotal } from "@/lib/pricing";

export type ItineraryTripSummary = {
  dayCount: number;
  nightCount: number;
  cities: string[];
  hotelNames: string[];
  addOnTotal: number;
  tripTotal: number;
  selectedUpgradeCount: number;
};

export function buildItineraryTripSummary(
  days: ItineraryDay[],
  segments: ItinerarySegment[],
  route: ItineraryRouteStop[],
  packagePrice?: number,
  options?: {
    packagePriceBasis?: PackagePriceBasis;
    travelers?: number;
    partyPricingConfirmed?: boolean;
    quotedTotal?: number;
    packagePriceIsPartyTotal?: boolean;
  },
): ItineraryTripSummary {
  const dayCount = days.length;
  const nightCount = segments.length
    ? segments.reduce((sum, s) => sum + s.nights, 0)
    : Math.max(0, dayCount - 1);

  const cities = route.map((stop) => stop.label.trim()).filter(Boolean);
  const hotelSet = new Set<string>();
  let selectedUpgradeCount = 0;

  for (const day of days) {
    for (const activity of day.activities) {
      if (
        activity.inclusion === "optional" &&
        activity.selected &&
        (activity.title.trim() || !activity.leisure)
      ) {
        selectedUpgradeCount += 1;
      }
      if ((activity.inclusion ?? "included") === "optional") continue;
      if (!activity.title.trim()) continue;
      if (isItineraryHotelActivity(activity)) {
        hotelSet.add(activity.title.trim());
      }
    }
  }

  const { addOns, total } = computeItineraryTotal(packagePrice, days, options);
  const quoted =
    options?.quotedTotal != null && options.quotedTotal > 0
      ? Math.round(options.quotedTotal)
      : undefined;
  const tripTotal = quoted ?? total;

  return {
    dayCount,
    nightCount,
    cities,
    hotelNames: [...hotelSet],
    addOnTotal: addOns,
    tripTotal,
    selectedUpgradeCount,
  };
}

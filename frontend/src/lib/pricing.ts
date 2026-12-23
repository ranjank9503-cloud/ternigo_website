import type { ItineraryDay } from "@/lib/api";
import type { PackagePriceBasis } from "@/lib/packageCatalogMeta";

export function formatInr(amount: number | undefined | null): string {
  if (amount === undefined || amount === null || Number.isNaN(amount)) return "";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export type ItineraryPriceBreakdown = {
  base: number;
  addOns: number;
  upgrades: number;
  total: number;
  addOnLines: { title: string; amount: number }[];
  upgradeLines: { title: string; amount: number }[];
};

/** Scale catalog unit price for the travelling party (basis set on the package). */
export function scalePackageBaseForParty(
  packagePrice: number | undefined,
  basis: PackagePriceBasis | undefined,
  travelers: number,
): number {
  const unit = typeof packagePrice === "number" && packagePrice > 0 ? packagePrice : 0;
  if (!unit) return 0;
  const n = Math.max(1, Math.round(travelers));
  if (basis === "single") return unit * n;
  if (basis === "group") return unit;
  if (n <= 2) return unit;
  return unit * Math.ceil(n / 2);
}

/** Before the guest confirms party size, per-person packages quote for one guest only. */
export function resolveTravelersForPackagePricing(
  basis: PackagePriceBasis | undefined,
  travelers: number | undefined,
  partyPricingConfirmed?: boolean,
): number {
  const defaultCount = basis === "single" ? 1 : 2;
  const n = Math.max(1, Math.round(travelers ?? defaultCount));
  if (basis === "single" && partyPricingConfirmed === false) {
    return 1;
  }
  return n;
}

export function computeItineraryTotal(
  packagePrice: number | undefined,
  days: ItineraryDay[],
  options?: {
    packagePriceBasis?: PackagePriceBasis;
    travelers?: number;
    partyPricingConfirmed?: boolean;
    /** CRM / shared itinerary: package price is already for the full party. */
    packagePriceIsPartyTotal?: boolean;
  },
): ItineraryPriceBreakdown {
  let addOns = 0;
  let upgrades = 0;
  const addOnLines: { title: string; amount: number }[] = [];
  const upgradeLines: { title: string; amount: number }[] = [];

  for (const day of days) {
    for (const activity of day.activities) {
      if (
        activity.inclusion === "optional" &&
        activity.selected === true &&
        typeof activity.price === "number" &&
        activity.price > 0
      ) {
        addOns += activity.price;
        addOnLines.push({
          title: activity.title || "Add-on",
          amount: activity.price,
        });
      }
      if (
        activity.upgradeSelected === true &&
        typeof activity.upgradePrice === "number" &&
        activity.upgradePrice > 0
      ) {
        upgrades += activity.upgradePrice;
        upgradeLines.push({
          title: activity.upgradeTitle || `${activity.title} upgrade`,
          amount: activity.upgradePrice,
        });
      }
    }
  }

  const travelers = resolveTravelersForPackagePricing(
    options?.packagePriceBasis,
    options?.travelers,
    options?.partyPricingConfirmed,
  );
  const base = options?.packagePriceIsPartyTotal
    ? typeof packagePrice === "number" && packagePrice > 0
      ? packagePrice
      : 0
    : scalePackageBaseForParty(packagePrice, options?.packagePriceBasis, travelers);
  return {
    base,
    addOns,
    upgrades,
    total: base + addOns + upgrades,
    addOnLines,
    upgradeLines,
  };
}

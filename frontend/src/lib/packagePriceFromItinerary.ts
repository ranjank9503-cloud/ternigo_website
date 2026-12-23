import type { ItineraryTemplateDay } from "@/lib/adminApi";
import type { ItineraryActivity } from "@/lib/api";

export type PackagePriceSource = "manual" | "itinerary";

export function normalizePackagePriceSource(
  value: string | undefined | null,
): PackagePriceSource {
  const source = String(value ?? "manual").trim().toLowerCase();
  return source === "itinerary" ? "itinerary" : "manual";
}

function linePrice(activity: ItineraryActivity): number | undefined {
  const stay = activity.stayPrice;
  if (typeof stay === "number" && stay > 0) return stay;
  const price = activity.price;
  if (typeof price === "number" && price > 0) return price;
  return undefined;
}

export function computeItineraryPackagePriceFromDays(
  days: ItineraryTemplateDay[],
): number | undefined {
  let total = 0;
  let hasLine = false;
  for (const day of days) {
    for (const activity of day.activities ?? []) {
      if ((activity.inclusion ?? "included") !== "included") continue;
      const line = linePrice(activity);
      if (line !== undefined) {
        total += line;
        hasLine = true;
      }
    }
  }
  return hasLine ? Math.round(total) : undefined;
}

export function resolveDisplayPackagePrice(
  packagePrice: number | undefined,
  packagePriceSource: PackagePriceSource | undefined,
  templateDays: ItineraryTemplateDay[],
): number | undefined {
  const source = packagePriceSource ?? "manual";
  if (source === "itinerary") {
    const computed = computeItineraryPackagePriceFromDays(templateDays);
    if (computed !== undefined) return computed;
  }
  return typeof packagePrice === "number" && packagePrice > 0 ? packagePrice : undefined;
}

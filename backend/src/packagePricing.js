import { normalizePrice } from "./itineraryMeta.js";

export function normalizePackagePriceSource(value) {
  const source = String(value ?? "manual").trim().toLowerCase();
  return source === "itinerary" ? "itinerary" : "manual";
}

/** Sum included line items from template days (one pass per template day, not cycled). */
export function computeItineraryPackagePriceFromDays(days) {
  if (!Array.isArray(days)) return undefined;
  let total = 0;
  let hasLine = false;

  for (const day of days) {
    for (const activity of day?.activities ?? []) {
      if (String(activity?.inclusion ?? "included").toLowerCase() !== "included") continue;
      const stayPrice = normalizePrice(activity?.stayPrice);
      const price = normalizePrice(activity?.price);
      const line = stayPrice ?? price;
      if (line !== undefined && line > 0) {
        total += line;
        hasLine = true;
      }
    }
  }

  return hasLine ? total : undefined;
}

export function resolveCatalogPlacePackagePrice(place, templateDays) {
  const source = normalizePackagePriceSource(place?.packagePriceSource);
  if (source === "itinerary") {
    const computed = computeItineraryPackagePriceFromDays(templateDays);
    if (computed !== undefined) return computed;
  }
  return normalizePrice(place?.packagePrice);
}

import type { ItineraryActivity } from "@/lib/api";

const NON_HOTEL_ITEM_TYPES = new Set([
  "activity",
  "transport",
  "restaurant",
  "place",
]);

/**
 * True when an itinerary row should render as a hotel/stay (not an experience card).
 * Explicit itemType wins — avoids treating activities as stays when propertySlug or title heuristics match.
 */
export function isItineraryHotelActivity(
  activity: Pick<
    ItineraryActivity,
    | "title"
    | "itemType"
    | "propertySlug"
    | "leisure"
    | "roomTypeName"
    | "mealPlan"
    | "stayPrice"
  >,
): boolean {
  if (activity.leisure || !String(activity.title ?? "").trim()) return false;

  const type = String(activity.itemType ?? "").trim().toLowerCase();
  if (type === "hotel") return true;
  if (NON_HOTEL_ITEM_TYPES.has(type)) return false;

  if (activity.roomTypeName?.trim() || activity.mealPlan?.trim()) return true;
  if (activity.stayPrice != null && activity.stayPrice > 0) return true;
  if (activity.propertySlug?.trim()) return true;

  const t = activity.title.toLowerCase();
  if (/\b(transfer|airport|pickup|drop-off|drop off)\b/.test(t)) return false;
  return (
    /\b(hotel|resort|radisson|marriott|hilton|hyatt|sheraton|ibis|villa)\b/.test(t) ||
    /\b(check-in|check in)\b/.test(t)
  );
}

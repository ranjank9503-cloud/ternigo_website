import type { ItineraryLibraryItem } from "@/lib/adminApi";
import {
  defaultActivityLibraryDetails,
  mergeActivityLibraryDetails,
} from "@/lib/activityLibrary";
import { supportsInclusion } from "@/lib/itineraryMeta";

/** Apply a partial update to a library item (type/inclusion rules). */
export function patchLibraryItem(
  item: ItineraryLibraryItem,
  patch: Partial<ItineraryLibraryItem>,
): ItineraryLibraryItem {
  const next = { ...item, ...patch };
  if (patch.type && !supportsInclusion(patch.type)) {
    delete next.inclusion;
    delete next.mealType;
  } else if (patch.type === "activity") {
    delete next.mealType;
    if (!next.activityDetails) {
      next.activityDetails = defaultActivityLibraryDetails();
    }
  }
  if (patch.type && patch.type !== "activity") {
    delete next.activityDetails;
  }
  if (patch.type === "restaurant" && !next.inclusion) {
    next.inclusion = "included";
  }
  if (patch.type === "activity" && !next.inclusion) {
    next.inclusion = "included";
  }
  if (patch.destinationSlug !== undefined) {
    const destinationSlug = String(patch.destinationSlug).trim();
    if (next.type === "activity") {
      next.activityDetails = mergeActivityLibraryDetails({
        ...next.activityDetails,
        destinationSlug,
      });
    }
  }
  return next;
}

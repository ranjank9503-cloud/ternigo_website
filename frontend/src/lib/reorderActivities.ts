import type { ItineraryActivity } from "@/lib/api";

/** Reorder items within a subset of activities (same inclusion block) by display indices. */
export function reorderActivitiesByIndices(
  activities: ItineraryActivity[],
  actIndices: number[],
  fromDisplayIndex: number,
  toDisplayIndex: number,
): ItineraryActivity[] {
  if (fromDisplayIndex === toDisplayIndex) return activities;
  if (fromDisplayIndex < 0 || toDisplayIndex < 0) return activities;
  if (fromDisplayIndex >= actIndices.length || toDisplayIndex >= actIndices.length) {
    return activities;
  }

  const ordered = actIndices.map((index) => activities[index]);
  const [moved] = ordered.splice(fromDisplayIndex, 1);
  ordered.splice(toDisplayIndex, 0, moved);

  const next = [...activities];
  actIndices.forEach((actIndex, position) => {
    next[actIndex] = ordered[position];
  });
  return next;
}

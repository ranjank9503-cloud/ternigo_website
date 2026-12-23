import type { ItineraryDay, PropertySummary } from "@/lib/api";
import { fetchProperty } from "@/lib/api";
import { isItineraryHotelActivity } from "@/lib/itineraryActivityKind";
import {
  propertyRefsFromSummaries,
  type PropertyItineraryRef,
} from "@/lib/itineraryPropertyRefs";

export function propertySlugsForItinerary(days: ItineraryDay[]): string[] {
  const slugs = new Set<string>();
  for (const day of days) {
    for (const activity of day.activities) {
      if (!isItineraryHotelActivity(activity)) continue;
      const slug = activity.propertySlug?.trim();
      if (slug) slugs.add(slug);
    }
  }
  return [...slugs];
}

/** Full property profiles include resolved room `images` summaries may omit. */
export async function enrichPropertyRefsForItinerary(
  summaries: PropertySummary[],
  days: ItineraryDay[],
): Promise<Record<string, PropertyItineraryRef>> {
  const base = propertyRefsFromSummaries(summaries);
  const slugs = propertySlugsForItinerary(days);
  if (!slugs.length) return base;

  const profiles = await Promise.all(
    slugs.map(async (slug) => {
      try {
        return await fetchProperty(slug);
      } catch {
        return null;
      }
    }),
  );

  const merged = { ...base };
  for (const profile of profiles) {
    if (!profile) continue;
    merged[profile.slug] = {
      thumbnailImage: profile.thumbnailImage,
      heroImages: profile.heroImages,
      virtualTourUrl: profile.virtualTourUrl,
      description: profile.description,
      roomTypes: profile.roomTypes.map((room) => ({
        name: room.name,
        description: room.description,
        images: room.images,
      })),
    };
  }
  return merged;
}
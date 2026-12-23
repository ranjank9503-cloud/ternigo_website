import type { ItineraryLibraryItem, PropertyProfile } from "@/lib/adminApi";
import type { ItineraryActivity } from "@/lib/api";
import type { PropertyItineraryRef } from "@/lib/itineraryPropertyRefs";

export type HotelRoomOption = {
  name: string;
  description?: string;
  images?: string[];
  mealPlans: string[];
  tentativePrice?: number;
};

export function roomOptionsForHotelActivity(
  activity: ItineraryActivity,
  library: ItineraryLibraryItem[],
  properties: PropertyProfile[],
): HotelRoomOption[] {
  const slug = activity.propertySlug?.trim();
  if (slug) {
    const property = properties.find((p) => p.slug === slug);
    if (property?.roomTypes?.length) {
      return property.roomTypes.map((room) => ({
        name: room.name,
        description: room.description,
        images: room.images,
        mealPlans: room.mealPlans ?? [],
        tentativePrice: room.tentativePrice,
      }));
    }
  }

  const libItem = library.find(
    (item) =>
      item.type === "hotel" &&
      (item.propertySlug === slug ||
        (slug && item.id === `property-hotel-${slug}`) ||
        item.name === activity.title),
  );
  if (libItem?.roomTypes?.length) {
    return libItem.roomTypes.map((room) => ({
      name: room.name,
      description: room.description,
      mealPlans: room.mealPlans ?? [],
      tentativePrice: room.tentativePrice,
    }));
  }

  return [];
}

export function roomOptionsFromPropertyRefs(
  activity: ItineraryActivity,
  propertyRefs: Record<string, PropertyItineraryRef>,
): HotelRoomOption[] {
  const slug = activity.propertySlug?.trim();
  if (!slug) return [];
  const ref = propertyRefs[slug];
  if (!ref?.roomTypes?.length) return [];
  return ref.roomTypes.map((room) => ({
    name: room.name,
    description: room.description,
    images: (room as { images?: string[] }).images,
    mealPlans: (room as { mealPlans?: string[] }).mealPlans ?? [],
    tentativePrice: (room as { tentativePrice?: number }).tentativePrice,
  }));
}


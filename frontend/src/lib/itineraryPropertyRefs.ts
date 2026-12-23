import type { ItineraryActivity, PropertySummary } from "@/lib/api";
import { findPropertyRoom } from "@/lib/roomTypeMatch";
import { normalizeVirtualTourUrl } from "@/lib/virtualTour";

export type PropertyItineraryRef = Pick<
  PropertySummary,
  "thumbnailImage" | "heroImages" | "virtualTourUrl" | "description" | "roomTypes"
>;

export function propertyRefsFromSummaries(
  properties: PropertySummary[],
): Record<string, PropertyItineraryRef> {
  const out: Record<string, PropertyItineraryRef> = {};
  for (const p of properties) {
    out[p.slug] = {
      thumbnailImage: p.thumbnailImage,
      heroImages: p.heroImages,
      virtualTourUrl: p.virtualTourUrl,
      description: p.description,
      roomTypes: p.roomTypes,
    };
  }
  return out;
}

export function resolveActivityVirtualTour(
  activity: ItineraryActivity,
  refs: Record<string, PropertyItineraryRef>,
): string | undefined {
  const direct = normalizeVirtualTourUrl(activity.virtualTourUrl);
  if (direct) return direct;
  const slug = activity.propertySlug?.trim();
  if (!slug) return undefined;
  return normalizeVirtualTourUrl(refs[slug]?.virtualTourUrl);
}

export function resolveActivityHeroImage(
  activity: ItineraryActivity,
  refs: Record<string, PropertyItineraryRef>,
): string | undefined {
  if (activity.image?.trim()) return activity.image;
  const slug = activity.propertySlug?.trim();
  if (!slug) return undefined;
  const ref = refs[slug];
  return ref?.thumbnailImage || ref?.heroImages?.[0];
}

function uniqUrls(urls: string[]): string[] {
  return [...new Set(urls.map((u) => u.trim()).filter(Boolean))];
}

/** Resort / activity gallery only (excludes room-category photos). */
export function resolveActivityHotelGallery(
  activity: ItineraryActivity,
  refs: Record<string, PropertyItineraryRef>,
): string[] {
  const fromActivity = [activity.image, ...(activity.gallery ?? [])].filter(Boolean) as string[];
  if (fromActivity.length > 1 || (fromActivity.length === 1 && fromActivity[0])) {
    return uniqUrls(fromActivity);
  }
  const slug = activity.propertySlug?.trim();
  if (!slug) return uniqUrls(fromActivity);
  const ref = refs[slug];
  const fromProperty = [ref?.thumbnailImage, ...(ref?.heroImages ?? [])].filter(
    Boolean,
  ) as string[];
  return uniqUrls([...fromActivity, ...fromProperty]);
}

export function resolveActivityRoomGallery(
  activity: ItineraryActivity,
  refs: Record<string, PropertyItineraryRef>,
): string[] {
  const fromActivity = uniqUrls(activity.roomGallery ?? []);
  if (fromActivity.length) return fromActivity;

  const roomName = activity.roomTypeName?.trim();
  const slug = activity.propertySlug?.trim();
  if (!slug || !roomName) return [];
  const room = findPropertyRoom(refs[slug]?.roomTypes, roomName);
  const images = (room as { images?: string[] } | undefined)?.images ?? [];
  return uniqUrls(images);
}

export function resolveActivityGallery(
  activity: ItineraryActivity,
  refs: Record<string, PropertyItineraryRef>,
): string[] {
  return uniqUrls([
    ...resolveActivityHotelGallery(activity, refs),
    ...resolveActivityRoomGallery(activity, refs),
  ]);
}

export function resolveActivityHotelDescription(
  activity: ItineraryActivity,
  refs: Record<string, PropertyItineraryRef>,
): string | undefined {
  const onActivity = String(activity.description ?? "").trim();
  if (onActivity) return onActivity;
  const slug = activity.propertySlug?.trim();
  if (!slug) return undefined;
  const fromProperty = String(refs[slug]?.description ?? "").trim();
  return fromProperty || undefined;
}

/** Meal plan on the stay row, else single plan configured on the property room. */
export function resolveActivityMealPlan(
  activity: ItineraryActivity,
  refs: Record<string, PropertyItineraryRef>,
): string | undefined {
  const direct = activity.mealPlan?.trim();
  if (direct) return direct;
  const roomName = activity.roomTypeName?.trim();
  const slug = activity.propertySlug?.trim();
  if (!slug || !roomName) return undefined;
  const room = findPropertyRoom(refs[slug]?.roomTypes, roomName);
  const plans = (room as { mealPlans?: string[] } | undefined)?.mealPlans ?? [];
  if (plans.length === 1) return plans[0];
  return undefined;
}

export function resolveActivityRoomDescription(
  activity: ItineraryActivity,
  refs: Record<string, PropertyItineraryRef>,
): string | undefined {
  const onActivity = String(activity.roomDescription ?? "").trim();
  if (onActivity) return onActivity;
  const roomName = String(activity.roomTypeName ?? "").trim();
  if (!roomName) return undefined;
  const slug = activity.propertySlug?.trim();
  if (!slug) return undefined;
  const room = findPropertyRoom(refs[slug]?.roomTypes, roomName);
  const fromProperty = String(room?.description ?? "").trim();
  return fromProperty || undefined;
}

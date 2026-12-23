import type { PropertyProfile } from "@/lib/adminApi";
import { fetchAdminMediaPreview } from "@/lib/adminApi";
import type { ItineraryDay } from "@/lib/api";
import type { PropertyItineraryRef } from "@/lib/itineraryPropertyRefs";
import { isStoredMediaKey, mediaSrc } from "@/lib/media";

const resolvedCache = new Map<string, string>();

/** Resolve stored keys to signed URLs for admin preview (matches server-side resolveMediaUrl). */
export async function resolveMediaRefClient(stored: string | undefined | null): Promise<string> {
  const trimmed = String(stored ?? "").trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  if (resolvedCache.has(trimmed)) {
    return resolvedCache.get(trimmed)!;
  }

  let resolved = mediaSrc(trimmed);
  if (isStoredMediaKey(trimmed)) {
    try {
      const { url } = await fetchAdminMediaPreview(trimmed);
      if (url?.startsWith("http")) resolved = url;
    } catch {
      // Fall back to CDN / S3 URL from mediaSrc when preview API fails.
    }
  }

  resolvedCache.set(trimmed, resolved);
  return resolved;
}

export async function resolveItineraryDaysMediaClient(days: ItineraryDay[]): Promise<ItineraryDay[]> {
  return Promise.all(
    days.map(async (day) => ({
      ...day,
      ...(day.image ? { image: await resolveMediaRefClient(day.image) } : {}),
      ...(day.gallery?.length
        ? { gallery: await Promise.all(day.gallery.map((item) => resolveMediaRefClient(item))) }
        : {}),
      activities: await Promise.all(
        day.activities.map(async (activity) => ({
          ...activity,
          ...(activity.image ? { image: await resolveMediaRefClient(activity.image) } : {}),
          ...(activity.gallery?.length
            ? {
                gallery: await Promise.all(
                  activity.gallery.map((item) => resolveMediaRefClient(item)),
                ),
              }
            : {}),
          ...(activity.roomGallery?.length
            ? {
                roomGallery: await Promise.all(
                  activity.roomGallery.map((item) => resolveMediaRefClient(item)),
                ),
              }
            : {}),
        })),
      ),
    })),
  );
}

export async function resolveAdminPropertyItineraryRefs(
  profiles: PropertyProfile[],
): Promise<Record<string, PropertyItineraryRef>> {
  const out: Record<string, PropertyItineraryRef> = {};
  for (const profile of profiles) {
    out[profile.slug] = {
      thumbnailImage: await resolveMediaRefClient(profile.thumbnailImage),
      heroImages: await Promise.all(
        (profile.heroImages ?? []).map((item) => resolveMediaRefClient(item)),
      ),
      virtualTourUrl: profile.virtualTourUrl,
      description: profile.description,
      roomTypes: await Promise.all(
        (profile.roomTypes ?? []).map(async (room) => ({
          name: room.name,
          description: room.description,
          images: await Promise.all((room.images ?? []).map((item) => resolveMediaRefClient(item))),
        })),
      ),
    };
  }
  return out;
}

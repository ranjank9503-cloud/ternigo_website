import { listPropertiesPublic } from "./propertyProfiles.js";
import { resolveMediaUrl } from "./mediaUrls.js";

/** @typedef {{ thumbnailImage?: string; heroImages?: string[] }} PropertyItineraryRef */

export async function buildPropertyRefsForBooking(booking) {
  const destinationSlug = String(booking?.destinationSlug ?? "").trim();
  if (!destinationSlug) return /** @type {Record<string, PropertyItineraryRef>} */ ({});

  const properties = await listPropertiesPublic({ destinationSlug });
  /** @type {Record<string, PropertyItineraryRef>} */
  const out = {};
  for (const property of properties) {
    out[property.slug] = {
      thumbnailImage: property.thumbnailImage,
      heroImages: property.heroImages,
    };
  }
  return out;
}

export function resolveActivityHeroImage(activity, refs) {
  if (activity?.image?.trim()) return activity.image.trim();
  const slug = String(activity?.propertySlug ?? "").trim();
  if (!slug) return "";
  const ref = refs[slug];
  return ref?.thumbnailImage || ref?.heroImages?.[0] || "";
}

export function resolveActivityGallery(activity, refs) {
  const fromActivity = [
    activity?.image,
    ...(Array.isArray(activity?.gallery) ? activity.gallery : []),
  ]
    .map((item) => String(item ?? "").trim())
    .filter(Boolean);

  if (fromActivity.length > 1) {
    return [...new Set(fromActivity)];
  }

  const slug = String(activity?.propertySlug ?? "").trim();
  const fromProperty = [];
  if (slug && refs[slug]) {
    const ref = refs[slug];
    if (ref.thumbnailImage) fromProperty.push(ref.thumbnailImage);
    if (Array.isArray(ref.heroImages)) fromProperty.push(...ref.heroImages);
  }

  const merged = [...new Set([...fromActivity, ...fromProperty])].filter(Boolean);
  return merged;
}

export async function resolveSignedImageUrl(raw) {
  const url = await resolveMediaUrl(raw);
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return "";
}

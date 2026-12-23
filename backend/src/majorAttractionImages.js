import { isRemovedUnsplashRef, unsplashImageUrl } from "./unsplashMedia.js";

/**
 * Verified Unsplash photo IDs for major attraction cards (destination slug → attraction name).
 * Used when stored image is missing or points at a removed/broken Unsplash asset.
 */
const ATTRACTION_PHOTO_BY_DESTINATION = {
  bali: {
    "Ubud & Tegallalang": "photo-1537996194471-e657df975ab4",
    "Uluwatu Temple": "photo-1507525428034-b723cf961d3e",
    "Tanah Lot": "photo-1582719478250-c89cae4dc85b",
    "Mount Batur Sunrise Trek": "photo-1477587458883-47145ed94245",
    "Nusa Penida": "photo-1544551763-46a013bb70d5",
    "Seminyak & Canggu": "photo-1520250497591-112f2f40a3f4",
  },
};

export function majorAttractionImageRef(destinationSlug, attractionName, storedImage) {
  const dest = String(destinationSlug ?? "").trim();
  const name = String(attractionName ?? "").trim();
  const stored = String(storedImage ?? "").trim();

  if (stored && !isRemovedUnsplashRef(stored)) {
    return stored;
  }

  const fallbackId = ATTRACTION_PHOTO_BY_DESTINATION[dest]?.[name];
  if (fallbackId) {
    return unsplashImageUrl(fallbackId) || fallbackId;
  }

  return "";
}

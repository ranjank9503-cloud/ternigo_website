import { getDestinationProfileBySlug } from "../destinationProfiles.js";

/** Fallback centroids for live package slugs (destination-level). */
const FALLBACK_PINS = {
  vietnam: { lat: 21.0285, lng: 105.8542, zoom: 5 },
  bali: { lat: -8.4095, lng: 115.1889, zoom: 8 },
  thailand: { lat: 13.7563, lng: 100.5018, zoom: 6 },
  europe: { lat: 48.8566, lng: 2.3522, zoom: 5 },
  "sri-lanka": { lat: 7.8731, lng: 80.7718, zoom: 7 },
  maldives: { lat: 3.2028, lng: 73.2207, zoom: 7 },
  singapore: { lat: 1.3521, lng: 103.8198, zoom: 10 },
  goa: { lat: 15.2993, lng: 74.124, zoom: 9 },
};

export function mapPinForDestinationSlug(slug) {
  const key = String(slug ?? "").trim().toLowerCase();
  if (!key) return null;

  const profile = getDestinationProfileBySlug(key);
  if (profile?.mapPin?.lat != null && profile?.mapPin?.lng != null) {
    return {
      lat: profile.mapPin.lat,
      lng: profile.mapPin.lng,
      zoom: profile.mapPin.zoom ?? 8,
      label: profile.name ?? key,
    };
  }

  const fallback = FALLBACK_PINS[key];
  if (fallback) {
    return { ...fallback, label: key };
  }

  return null;
}

export function attachMapPinToCandidate(candidate) {
  const destSlug = candidate.destinationSlug ?? candidate.packageSlug;
  const pin = mapPinForDestinationSlug(destSlug);
  return pin ? { ...candidate, mapPin: pin } : candidate;
}

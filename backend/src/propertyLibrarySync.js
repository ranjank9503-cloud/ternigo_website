import { getRawPropertyProfiles } from "./propertyProfiles.js";
import { getItineraryLibrary, saveItineraryLibrary } from "./itineraryLibrary.js";

export const PROPERTY_HOTEL_ID_PREFIX = "property-hotel-";

export function propertyHotelLibraryId(slug) {
  return `${PROPERTY_HOTEL_ID_PREFIX}${String(slug ?? "").trim()}`;
}

function normalizeRoomTypes(roomTypes) {
  if (!Array.isArray(roomTypes)) return undefined;
  const out = roomTypes
    .map((room) => {
      const name = String(room?.name ?? "").trim();
      if (!name) return null;
      const mealPlans = Array.isArray(room.mealPlans)
        ? room.mealPlans.map((p) => String(p).trim()).filter(Boolean)
        : [];
      const tentativePrice =
        room.tentativePrice !== undefined && room.tentativePrice !== null
          ? Number(room.tentativePrice)
          : undefined;
      return {
        name,
        ...(String(room?.description ?? "").trim()
          ? { description: String(room.description).trim() }
          : {}),
        ...(mealPlans.length ? { mealPlans } : {}),
        ...(Number.isFinite(tentativePrice) && tentativePrice >= 0
          ? { tentativePrice: Math.round(tentativePrice) }
          : {}),
      };
    })
    .filter(Boolean);
  return out.length ? out : undefined;
}

/** @param {import("./propertyProfiles.js").PropertyProfile | Record<string, unknown>} property */
export function propertyToLibraryHotelItem(property) {
  const slug = String(property?.slug ?? "").trim();
  const name = String(property?.name ?? "").trim();
  if (!slug || !name) return null;

  const destinationSlug = String(
    property?.destinationSlug ?? property?.destination ?? "",
  ).trim();
  const star = String(property?.category ?? property?.starCategory ?? "").trim();
  const gallery = Array.isArray(property?.heroImages)
    ? property.heroImages.map((u) => String(u).trim()).filter(Boolean)
    : [];

  return {
    id: propertyHotelLibraryId(slug),
    type: "hotel",
    name,
    ...(property?.description
      ? { description: String(property.description).trim() }
      : property?.shortDescription
        ? { description: String(property.shortDescription).trim() }
        : {}),
    ...(destinationSlug ? { destinationSlug } : {}),
    defaultTime: "Evening",
    defaultTimeSlot: "evening",
    inclusion: "included",
    ...(property?.thumbnailImage ? { imageUrl: String(property.thumbnailImage).trim() } : {}),
    ...(gallery.length ? { gallery } : {}),
    ...(star ? { stayTier: star } : {}),
    ...(String(property?.virtualTourUrl ?? "").trim()
      ? { virtualTourUrl: String(property.virtualTourUrl).trim() }
      : {}),
    propertySlug: slug,
    roomTypes: normalizeRoomTypes(property?.roomTypes),
    syncedFromProperty: true,
  };
}

export function mergePropertyHotelsIntoLibraryItems(items, properties) {
  const list = Array.isArray(items) ? items.map((item) => ({ ...item })) : [];
  const byId = new Map(list.map((item) => [item.id, item]));

  for (const property of properties ?? []) {
    const hotel = propertyToLibraryHotelItem(property);
    if (!hotel) continue;
    const existing = byId.get(hotel.id);
    if (existing && existing.syncedFromProperty !== true && !existing.propertySlug) {
      continue;
    }
    byId.set(hotel.id, { ...existing, ...hotel });
  }

  return [...byId.values()];
}

export function getItineraryLibraryWithPropertyHotels() {
  const { items } = getItineraryLibrary();
  const { properties } = getRawPropertyProfiles();
  return { items: mergePropertyHotelsIntoLibraryItems(items, properties) };
}

export async function syncPropertyHotelsToLibrary() {
  const { properties } = getRawPropertyProfiles();
  const { items } = getItineraryLibrary();
  const merged = mergePropertyHotelsIntoLibraryItems(items, properties);
  return saveItineraryLibrary({ items: merged });
}

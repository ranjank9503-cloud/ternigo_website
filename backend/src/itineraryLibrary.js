import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { getSiteConfig, setSiteConfig } from "./siteConfig.js";
import { normalizeActivityLibraryDetails } from "./activityLibraryMeta.js";
import { listDestinationProfiles } from "./destinationProfiles.js";
import { inferDestinationSlugFromLibraryId } from "./itineraryLibraryDestinations.js";
import {
  INCLUSIONS,
  normalizeInclusion,
  normalizeMealType,
  normalizePrice,
  normalizeTimeSlot,
} from "./itineraryMeta.js";

const libraryPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "data",
  "itinerary-library.json",
);

const ITEM_TYPES = new Set(["place", "hotel", "activity", "restaurant", "transport"]);

let cached;

function loadLibraryFromFile() {
  return JSON.parse(readFileSync(libraryPath, "utf8"));
}

function loadLibrary() {
  if (!cached) {
    cached = loadLibraryFromFile();
  }
  return cached;
}

export async function hydrateLibraryCache() {
  const fromDb = await getSiteConfig("itinerary_library");
  if (fromDb && typeof fromDb === "object" && Array.isArray(fromDb.items)) {
    cached = fromDb;
    return;
  }
  cached = loadLibraryFromFile();
}

export function clearLibraryCache() {
  cached = undefined;
}

export function getItineraryLibrary() {
  const data = loadLibrary();
  return {
    items: data.items.map((item) => ({ ...item })),
  };
}

function normalizeVirtualTourUrl(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return undefined;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

function validateItem(item, index) {
  const name = String(item?.name ?? "").trim();
  if (!name) {
    return `Item #${index + 1}: name is required.`;
  }
  const type = String(item?.type ?? "").trim().toLowerCase();
  if (!ITEM_TYPES.has(type)) {
    return `Item #${index + 1}: type must be one of ${[...ITEM_TYPES].join(", ")}.`;
  }
  return null;
}

function normalizeLibraryItem(raw) {
  const id = String(raw.id ?? "").trim() || randomUUID();
  const type = String(raw.type).trim().toLowerCase();
  const name = String(raw.name).trim();
  const gallery = Array.isArray(raw.gallery)
    ? raw.gallery.map((u) => String(u).trim()).filter(Boolean)
    : [];
  const knownSlugs = listDestinationProfiles().map((d) => d.slug);
  let destinationSlug = String(raw.destinationSlug ?? "").trim();
  if (!destinationSlug && type === "activity") {
    destinationSlug = String(raw.activityDetails?.destinationSlug ?? "").trim();
  }
  if (!destinationSlug) {
    destinationSlug = inferDestinationSlugFromLibraryId(id, knownSlugs);
  }

  let activityDetails =
    type === "activity"
      ? normalizeActivityLibraryDetails(
          destinationSlug
            ? { ...raw.activityDetails, destinationSlug }
            : raw.activityDetails,
          { name },
        )
      : undefined;

  return {
    id,
    type,
    name,
    ...(raw.description ? { description: String(raw.description).trim() } : {}),
    ...(raw.location ? { location: String(raw.location).trim() } : {}),
    ...(raw.defaultTime ? { defaultTime: String(raw.defaultTime).trim() } : {}),
    ...(normalizeTimeSlot(raw.defaultTimeSlot)
      ? { defaultTimeSlot: normalizeTimeSlot(raw.defaultTimeSlot) }
      : {}),
    ...(raw.imageUrl ? { imageUrl: String(raw.imageUrl).trim() } : {}),
    ...(gallery.length ? { gallery } : {}),
    ...(raw.stayTier ? { stayTier: String(raw.stayTier).trim() } : {}),
    ...(raw.upgradeTitle ? { upgradeTitle: String(raw.upgradeTitle).trim() } : {}),
    ...(normalizePrice(raw.upgradePrice) !== undefined
      ? { upgradePrice: normalizePrice(raw.upgradePrice) }
      : {}),
    ...(raw.inclusion && INCLUSIONS.has(String(raw.inclusion).trim().toLowerCase())
      ? { inclusion: normalizeInclusion(raw.inclusion) }
      : {}),
    ...(normalizeMealType(raw.mealType) ? { mealType: normalizeMealType(raw.mealType) } : {}),
    ...(normalizePrice(raw.price) !== undefined ? { price: normalizePrice(raw.price) } : {}),
    ...(destinationSlug ? { destinationSlug } : {}),
    ...(activityDetails ? { activityDetails } : {}),
    ...(String(raw.propertySlug ?? "").trim()
      ? { propertySlug: String(raw.propertySlug).trim() }
      : {}),
    ...(normalizeVirtualTourUrl(raw.virtualTourUrl)
      ? { virtualTourUrl: normalizeVirtualTourUrl(raw.virtualTourUrl) }
      : {}),
    ...(raw.syncedFromProperty === true ? { syncedFromProperty: true } : {}),
    ...(Array.isArray(raw.roomTypes) && raw.roomTypes.length
      ? {
          roomTypes: raw.roomTypes
            .map((room) => {
              const name = String(room?.name ?? "").trim();
              if (!name) return null;
              const mealPlans = Array.isArray(room.mealPlans)
                ? room.mealPlans.map((p) => String(p).trim()).filter(Boolean)
                : [];
              const tentativePrice = normalizePrice(room?.tentativePrice);
              return {
                name,
                ...(String(room?.description ?? "").trim()
                  ? { description: String(room.description).trim() }
                  : {}),
                ...(mealPlans.length ? { mealPlans } : {}),
                ...(tentativePrice !== undefined ? { tentativePrice } : {}),
              };
            })
            .filter(Boolean),
        }
      : {}),
  };
}

export async function patchItineraryLibrary(body) {
  if (!body || typeof body !== "object") {
    return { error: "Invalid library payload.", status: 400 };
  }

  const incoming = Array.isArray(body.items) ? body.items : [];
  await hydrateLibraryCache();

  const baseItems = body.replace === true ? [] : getItineraryLibrary().items;
  const byId = new Map(baseItems.map((item) => [item.id, item]));

  for (let i = 0; i < incoming.length; i += 1) {
    const err = validateItem(incoming[i], i);
    if (err) return { error: err, status: 400 };
    const normalized = normalizeLibraryItem(incoming[i]);
    byId.set(normalized.id, normalized);
  }

  if (Array.isArray(body.keepIds)) {
    const keep = new Set(body.keepIds.map((id) => String(id).trim()).filter(Boolean));
    for (const id of byId.keys()) {
      if (!keep.has(id)) byId.delete(id);
    }
  }

  return saveItineraryLibrary({ items: [...byId.values()] });
}

export async function saveItineraryLibrary(body) {
  if (!body || typeof body !== "object") {
    return { error: "Invalid library payload.", status: 400 };
  }

  const items = Array.isArray(body.items) ? body.items : null;
  if (!items) {
    return { error: "items array is required.", status: 400 };
  }

  const normalized = [];
  const ids = new Set();

  for (let i = 0; i < items.length; i += 1) {
    const err = validateItem(items[i], i);
    if (err) return { error: err, status: 400 };

    const item = normalizeLibraryItem(items[i]);
    if (ids.has(item.id)) {
      return { error: `Duplicate item id: ${item.id}`, status: 400 };
    }
    ids.add(item.id);
    normalized.push(item);
  }

  const payload = { items: normalized };
  cached = payload;
  await setSiteConfig("itinerary_library", payload);
  try {
    writeFileSync(libraryPath, `${JSON.stringify(payload, null, 2)}\n`);
  } catch {
    // Read-only filesystem — Postgres is source of truth.
  }

  return { library: getItineraryLibrary(), status: 200 };
}

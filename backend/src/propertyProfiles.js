import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getSiteConfig, setSiteConfig } from "./siteConfig.js";
import { resolveMediaUrl, resolveMediaList } from "./mediaUrls.js";
import { slugify } from "./destinationProfiles.js";
import { getDestinationProfileBySlug } from "./destinationProfiles.js";
import { isLive } from "./publish.js";

const dataPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "data",
  "property-profiles.json",
);

export const PROPERTY_STAR_CATEGORIES = new Set([
  "3 star",
  "4 star",
  "5 star",
  "Luxury",
  "Boutique",
]);

export const MIN_PUBLIC_REVIEW_SCORE = 8.5;

let cached;

function loadFromFile() {
  return JSON.parse(readFileSync(dataPath, "utf8"));
}

function loadDocument() {
  if (!cached) {
    cached = loadFromFile();
  }
  return cached;
}

export async function hydratePropertyProfilesCache() {
  const fromDb = await getSiteConfig("property_profiles");
  if (fromDb && typeof fromDb === "object" && Array.isArray(fromDb.properties)) {
    cached = fromDb;
    return;
  }
  cached = loadFromFile();
}

export function clearPropertyProfilesCache() {
  cached = undefined;
}

function stringList(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

function normalizePrice(value) {
  if (value === undefined || value === null || value === "") return undefined;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return Math.round(num);
}

function normalizeVirtualTourUrl(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return "";
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") return "";
    return url.toString();
  } catch {
    return "";
  }
}

function normalizeReviewScore(value) {
  if (value === undefined || value === null || value === "") return undefined;
  const num = Number(value);
  if (!Number.isFinite(num)) return undefined;
  return Math.round(num * 10) / 10;
}

function normalizeAddOns(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => ({
      item: String(item?.item ?? "").trim(),
      price: normalizePrice(item?.price),
    }))
    .filter((item) => item.item && item.price !== undefined);
}

function normalizeTransfers(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => ({
      type: String(item?.type ?? "").trim(),
      duration: String(item?.duration ?? "").trim(),
    }))
    .filter((item) => item.type);
}

function normalizeActivities(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => ({
      name: String(item?.name ?? "").trim(),
      type: String(item?.type ?? "").trim(),
    }))
    .filter((item) => item.name);
}

function normalizeAttractionsNearby(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => ({
      name: String(item?.name ?? "").trim(),
      distance: String(item?.distance ?? "").trim(),
    }))
    .filter((item) => item.name);
}

function normalizeMapLocation(raw) {
  if (!raw || typeof raw !== "object") return undefined;
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return undefined;
  return { lat, lng };
}

function normalizePropertyPolicy(raw) {
  if (!raw || typeof raw !== "object") return {};
  const out = {};
  for (const key of ["checkIn", "checkOut", "cancellation", "children", "pets", "notes"]) {
    const value = String(raw[key] ?? "").trim();
    if (value) out[key] = value;
  }
  return out;
}

function normalizeRoomType(raw) {
  const name = String(raw?.name ?? "").trim();
  if (!name) return null;
  const images = Array.isArray(raw.images)
    ? raw.images.map((u) => String(u).trim()).filter(Boolean)
    : [];
  return {
    name,
    ...(String(raw?.description ?? "").trim()
      ? { description: String(raw.description).trim() }
      : {}),
    images,
    ...(raw.video ? { video: String(raw.video).trim() } : {}),
    amenities: stringList(raw.amenities),
    ...(normalizePrice(raw.tentativePrice) !== undefined
      ? { tentativePrice: normalizePrice(raw.tentativePrice) }
      : {}),
    mealPlans: stringList(raw.mealPlans),
  };
}

export function normalizePropertyProfile(raw, { slug: slugOverride, preserveReviews } = {}) {
  const name = String(raw?.name ?? "").trim();
  const slug = String(slugOverride ?? raw?.slug ?? "").trim() || slugify(name);
  const destinationSlug = String(raw?.destinationSlug ?? "").trim();
  const categoryRaw = String(raw?.category ?? "").trim();
  const category = PROPERTY_STAR_CATEGORIES.has(categoryRaw) ? categoryRaw : "";

  const roomTypes = Array.isArray(raw?.roomTypes)
    ? raw.roomTypes.map(normalizeRoomType).filter(Boolean)
    : [];

  const virtualTourUrl = normalizeVirtualTourUrl(raw?.virtualTourUrl);

  const profile = {
    slug,
    destinationSlug,
    name: name || slug,
    cityName: String(raw?.cityName ?? "").trim(),
    place: String(raw?.place ?? "").trim(),
    description: String(raw?.description ?? "").trim(),
    category,
    subCategory: stringList(raw?.subCategory),
    vibes: stringList(raw?.vibes),
    thumbnailImage: String(raw?.thumbnailImage ?? "").trim(),
    heroImages: stringList(raw?.heroImages),
    propertyVideo: String(raw?.propertyVideo ?? "").trim(),
    ...(virtualTourUrl ? { virtualTourUrl } : {}),
    travellerStories: stringList(raw?.travellerStories),
    roomTypes,
    specialOffers: String(raw?.specialOffers ?? "").trim(),
    inclusions: stringList(raw?.inclusions),
    exclusions: stringList(raw?.exclusions),
    addOns: normalizeAddOns(raw?.addOns),
    mapLocation: normalizeMapLocation(raw?.mapLocation),
    nearestAirport: String(raw?.nearestAirport ?? "").trim(),
    transferDetails: normalizeTransfers(raw?.transferDetails),
    facilities: stringList(raw?.facilities),
    activities: normalizeActivities(raw?.activities),
    attractionsNearby: normalizeAttractionsNearby(raw?.attractionsNearby),
    bestTimeToVisit: stringList(raw?.bestTimeToVisit),
    propertyPolicy: normalizePropertyPolicy(raw?.propertyPolicy),
    houseRules: stringList(raw?.houseRules),
    live: raw?.live !== false,
  };

  if (preserveReviews !== undefined) {
    const score = normalizeReviewScore(preserveReviews);
    if (score !== undefined) profile.reviews = score;
  }

  return profile;
}

function validateProperty(property, index) {
  if (!property.slug) {
    return `Property #${index + 1}: slug is required.`;
  }
  if (!property.name) {
    return `Property #${index + 1}: name is required.`;
  }
  if (!property.destinationSlug) {
    return `Property #${index + 1}: destination is required.`;
  }
  return null;
}

export function meetsReviewFloor(property) {
  const score = property?.reviews;
  if (score === undefined || score === null) return true;
  return Number(score) >= MIN_PUBLIC_REVIEW_SCORE;
}

export function isPublicProperty(property) {
  return isLive(property) && meetsReviewFloor(property);
}

export function getRawPropertyProfiles() {
  const doc = loadDocument();
  return {
    properties: (doc.properties ?? []).map((item) =>
      normalizePropertyProfile(item, { preserveReviews: item?.reviews }),
    ),
  };
}

export function getPropertyBySlug(slug) {
  const key = String(slug ?? "").trim();
  const found = loadDocument().properties?.find((item) => item.slug === key);
  if (!found) return null;
  return normalizePropertyProfile(found, { preserveReviews: found?.reviews });
}

export function listPropertyProfiles() {
  return getRawPropertyProfiles().properties;
}

function reviewsBySlugFromDocument() {
  const map = new Map();
  for (const item of loadDocument().properties ?? []) {
    const slug = String(item?.slug ?? "").trim();
    if (!slug) continue;
    const score = normalizeReviewScore(item?.reviews);
    if (score !== undefined) map.set(slug, score);
  }
  return map;
}

export async function savePropertyProfiles(body) {
  if (!body || typeof body !== "object") {
    return { error: "Invalid payload.", status: 400 };
  }
  const input = Array.isArray(body.properties) ? body.properties : null;
  if (!input) {
    return { error: "properties array is required.", status: 400 };
  }

  const priorReviews = reviewsBySlugFromDocument();
  const normalized = [];
  for (let i = 0; i < input.length; i += 1) {
    const draft = normalizePropertyProfile(input[i]);
    const err = validateProperty(draft, i);
    if (err) return { error: err, status: 400 };
    const seededReview = normalizeReviewScore(input[i]?.reviews);
    const preserveReviews = priorReviews.get(draft.slug) ?? seededReview;
    normalized.push(
      normalizePropertyProfile(input[i], {
        slug: draft.slug,
        preserveReviews,
      }),
    );
  }

  const slugs = new Set();
  for (const property of normalized) {
    if (slugs.has(property.slug)) {
      return { error: `Duplicate slug: ${property.slug}`, status: 400 };
    }
    slugs.add(property.slug);
  }

  const payload = { properties: normalized };
  cached = payload;
  await setSiteConfig("property_profiles", payload);
  try {
    writeFileSync(dataPath, `${JSON.stringify(payload, null, 2)}\n`);
  } catch {
    // Vercel: DB only
  }
  try {
    const { syncPropertyHotelsToLibrary } = await import("./propertyLibrarySync.js");
    await syncPropertyHotelsToLibrary();
  } catch (err) {
    console.error("property hotel library sync error", err);
  }
  return { properties: getRawPropertyProfiles().properties, status: 200 };
}

/** Reserved for review API sync — not exposed in admin save. */
export async function setPropertyReviewScore(slug, score) {
  const key = String(slug ?? "").trim();
  const nextScore = normalizeReviewScore(score);
  if (!key || nextScore === undefined) {
    return { error: "Invalid slug or score.", status: 400 };
  }

  const doc = loadDocument();
  const properties = (doc.properties ?? []).map((item) => {
    if (String(item?.slug ?? "").trim() !== key) return item;
    return { ...item, reviews: nextScore };
  });

  if (!properties.some((item) => String(item?.slug ?? "").trim() === key)) {
    return { error: "Property not found.", status: 404 };
  }

  const payload = { properties };
  cached = payload;
  await setSiteConfig("property_profiles", payload);
  try {
    writeFileSync(dataPath, `${JSON.stringify(payload, null, 2)}\n`);
  } catch {
    // Vercel: DB only
  }
  return { property: getPropertyBySlug(key), status: 200 };
}

function destinationPolicyFromSlug(destinationSlug) {
  const dest = getDestinationProfileBySlug(destinationSlug);
  if (!dest) return null;
  return {
    destinationSlug: dest.slug,
    destinationName: dest.name,
    visaPolicy: dest.visaPolicy ?? [],
    passportPolicy: dest.passportPolicy ?? [],
    travellerConduct: dest.placeRules ?? { dos: [], donts: [] },
    importantNotes: dest.importantNotes ?? [],
  };
}

async function resolvePropertyMedia(property) {
  return {
    ...property,
    thumbnailImage: await resolveMediaUrl(property.thumbnailImage),
    heroImages: await resolveMediaList(property.heroImages),
    roomTypes: await Promise.all(
      property.roomTypes.map(async (room) => ({
        ...room,
        images: room.images?.length ? await resolveMediaList(room.images) : [],
        ...(room.video ? { video: await resolveMediaUrl(room.video) } : {}),
      })),
    ),
  };
}

export async function getPropertyProfilePublic(slug) {
  const property = getPropertyBySlug(slug);
  if (!property || !isPublicProperty(property)) return null;

  const resolved = await resolvePropertyMedia(property);
  const destinationPolicy = destinationPolicyFromSlug(property.destinationSlug);

  return {
    ...resolved,
    destinationPolicy,
  };
}

export async function listPropertiesPublic({ destinationSlug } = {}) {
  const destFilter = String(destinationSlug ?? "").trim();
  const items = listPropertyProfiles().filter((item) => {
    if (!isPublicProperty(item)) return false;
    if (destFilter && item.destinationSlug !== destFilter) return false;
    return true;
  });

  return Promise.all(
    items.map(async (property) => {
      const thumbnailImage = await resolveMediaUrl(property.thumbnailImage);
      const prices = property.roomTypes
        .map((room) => room.tentativePrice)
        .filter((value) => value !== undefined);
      const tentativePriceFrom = prices.length ? Math.min(...prices) : undefined;
      const heroImages = await resolveMediaList(property.heroImages);
      const virtualTourUrl = normalizeVirtualTourUrl(property.virtualTourUrl);
      const roomTypes = await Promise.all(
        property.roomTypes.map(async (room) => ({
          name: room.name,
          ...(room.description ? { description: room.description } : {}),
          ...(room.images?.length ? { images: await resolveMediaList(room.images) } : {}),
        })),
      );
      const description = String(property.description ?? "").trim();
      return {
        slug: property.slug,
        destinationSlug: property.destinationSlug,
        name: property.name,
        ...(property.cityName ? { cityName: property.cityName } : {}),
        ...(property.place ? { place: property.place } : {}),
        category: property.category,
        subCategory: property.subCategory,
        vibes: property.vibes,
        thumbnailImage,
        ...(heroImages.length ? { heroImages } : {}),
        ...(virtualTourUrl ? { virtualTourUrl } : {}),
        ...(property.reviews !== undefined ? { reviews: property.reviews } : {}),
        ...(tentativePriceFrom !== undefined ? { tentativePriceFrom } : {}),
        ...(description ? { description } : {}),
        ...(roomTypes.length ? { roomTypes } : {}),
      };
    }),
  );
}

export async function listPropertySummariesForDestination(destinationSlug) {
  return listPropertiesPublic({ destinationSlug });
}

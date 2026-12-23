import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getSiteConfig, setSiteConfig } from "./siteConfig.js";
import { resolveMediaUrl, resolveMediaList } from "./mediaUrls.js";
import { getCatalogDocument } from "./catalog.js";
import { listPackages } from "./packages.js";
import { isFeaturedOnHome, isLive } from "./publish.js";
import { getDestinationLibraryForSlug } from "./destinationContentLibrary.js";
import { majorAttractionImageRef } from "./majorAttractionImages.js";

const dataPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "data",
  "destination-profiles.json",
);

const DESTINATION_TYPES = new Set(["Domestic", "International"]);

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

export async function hydrateDestinationProfilesCache() {
  const fromDb = await getSiteConfig("destination_profiles");
  if (fromDb && typeof fromDb === "object" && Array.isArray(fromDb.destinations)) {
    cached = fromDb;
    return;
  }
  cached = loadFromFile();
}

export function clearDestinationProfilesCache() {
  cached = undefined;
}

export function slugify(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function stringList(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

function normalizeAttractions(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => ({
      name: String(item?.name ?? "").trim(),
      ...(item?.image ? { image: String(item.image).trim() } : {}),
      ...(item?.desc ? { desc: String(item.desc).trim() } : {}),
    }))
    .filter((item) => item.name);
}

function normalizeAirports(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => ({
      code: String(item?.code ?? "").trim().toUpperCase(),
      name: String(item?.name ?? "").trim(),
    }))
    .filter((item) => item.code && item.name);
}

function normalizeDishes(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => ({
      name: String(item?.name ?? "").trim(),
      ...(item?.desc ? { desc: String(item.desc).trim() } : {}),
    }))
    .filter((item) => item.name);
}

function normalizePlaceRules(raw) {
  if (!raw || typeof raw !== "object") return { dos: [], donts: [] };
  return {
    dos: stringList(raw.dos),
    donts: stringList(raw.donts),
  };
}

function normalizeEmergencyNumbers(raw) {
  if (!raw || typeof raw !== "object") return {};
  const out = {};
  for (const [key, value] of Object.entries(raw)) {
    const label = String(key).trim();
    const phone = String(value ?? "").trim();
    if (label && phone) out[label] = phone;
  }
  return out;
}

function normalizeMapPin(raw) {
  if (!raw || typeof raw !== "object") return undefined;
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  const zoom = Number(raw.zoom);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return undefined;
  return {
    lat,
    lng,
    ...(Number.isFinite(zoom) ? { zoom } : {}),
  };
}

export function normalizeDestinationProfile(raw, { slug: slugOverride } = {}) {
  const name = String(raw?.name ?? "").trim();
  const slug = String(slugOverride ?? raw?.slug ?? "").trim() || slugify(name);
  const destinationType = String(raw?.destinationType ?? "International").trim();
  const type = DESTINATION_TYPES.has(destinationType) ? destinationType : "International";

  return {
    slug,
    name: name || slug,
    description: String(raw?.description ?? "").trim(),
    destinationType: type,
    vibes: stringList(raw?.vibes),
    visaFree: Boolean(raw?.visaFree),
    visaPolicy: stringList(raw?.visaPolicy),
    passportPolicy: stringList(raw?.passportPolicy),
    thumbnailImage: String(raw?.thumbnailImage ?? raw?.image ?? "").trim(),
    heroImages: stringList(raw?.heroImages ?? raw?.gallery),
    destinationVideo: String(raw?.destinationVideo ?? "").trim(),
    majorAttractions: normalizeAttractions(raw?.majorAttractions),
    airports: normalizeAirports(raw?.airports),
    localTransport: stringList(raw?.localTransport),
    recommendedDuration: String(raw?.recommendedDuration ?? "").trim(),
    timezone: String(raw?.timezone ?? "").trim(),
    bestTimeToVisit: stringList(raw?.bestTimeToVisit),
    season: String(raw?.season ?? "").trim(),
    averageDailyBudget: String(raw?.averageDailyBudget ?? "").trim(),
    currency: String(raw?.currency ?? "").trim().toUpperCase().slice(0, 3),
    currencyConversionCalculator: Boolean(raw?.currencyConversionCalculator),
    powerPlugType: String(raw?.powerPlugType ?? "").trim(),
    simConnectivity: String(raw?.simConnectivity ?? "").trim(),
    spokenLanguages: String(raw?.spokenLanguages ?? "").trim(),
    dietaryFoodInfo: String(raw?.dietaryFoodInfo ?? "").trim(),
    mustTryDishes: normalizeDishes(raw?.mustTryDishes),
    placeRules: normalizePlaceRules(raw?.placeRules),
    packingEssentials: stringList(raw?.packingEssentials),
    safetyIndex: String(raw?.safetyIndex ?? "").trim(),
    scamsToAvoid: stringList(raw?.scamsToAvoid),
    emergencyNumbers: normalizeEmergencyNumbers(raw?.emergencyNumbers),
    importantNotes: stringList(raw?.importantNotes),
    relatedBlogIds: stringList(raw?.relatedBlogIds),
    relatedItinerarySlugs: stringList(raw?.relatedItinerarySlugs),
    mapPin: normalizeMapPin(raw?.mapPin),
    featured: Boolean(raw?.featured),
    live: raw?.live !== false,
    inquiryName: String(raw?.inquiryName ?? name).trim() || name,
  };
}

function validateProfile(profile, index) {
  if (!profile.slug) {
    return `Destination #${index + 1}: slug is required.`;
  }
  if (!profile.name) {
    return `Destination #${index + 1}: name is required.`;
  }
  return null;
}

export function getRawDestinationProfiles() {
  const doc = loadDocument();
  return {
    destinations: (doc.destinations ?? []).map((item) => normalizeDestinationProfile(item)),
  };
}

export function getDestinationProfileBySlug(slug) {
  const key = String(slug ?? "").trim();
  const found = loadDocument().destinations?.find((item) => item.slug === key);
  if (!found) return null;
  return normalizeDestinationProfile(found);
}

export function listDestinationProfiles() {
  return getRawDestinationProfiles().destinations;
}

export function listFeaturedDestinationProfiles() {
  return listDestinationProfiles().filter((item) => isFeaturedOnHome(item));
}

function packagesForDestination(slug) {
  return listPackages().filter(
    (pkg) => isLive(pkg) && (pkg.destinationSlug ?? pkg.slug) === slug,
  );
}

export async function getDestinationProfilePublic(slug) {
  const profile = getDestinationProfileBySlug(slug);
  if (!profile || !isLive(profile)) return null;

  const library = getDestinationLibraryForSlug(slug);
  const packages = packagesForDestination(slug);

  const relatedSlugs = new Set([
    ...profile.relatedItinerarySlugs,
    ...packages.map((pkg) => pkg.slug),
  ]);

  const itineraryCards = packages.filter((pkg) => relatedSlugs.has(pkg.slug));

  const { listPropertySummariesForDestination } = await import("./propertyProfiles.js");
  const properties = await listPropertySummariesForDestination(slug);

  const propertyBySlug = new Map(properties.map((item) => [item.slug, item]));
  const propertyByNameKey = new Map(
    properties.map((item) => [slugify(item.name), item]),
  );

  const libraryStays = await Promise.all(
    (library?.hotels ?? []).map(async (hotel) => {
      const imageSource = hotel.image || hotel.gallery?.[0] || "";
      const image = imageSource ? await resolveMediaUrl(imageSource) : undefined;
      const generatedSlug = `${slug}-${slugify(hotel.name)}`;
      const matched =
        propertyBySlug.get(generatedSlug) ?? propertyByNameKey.get(slugify(hotel.name));
      const propertySlug = matched?.slug;
      return {
        ...hotel,
        slug: generatedSlug,
        ...(propertySlug ? { propertySlug } : {}),
        image,
        gallery: hotel.gallery?.length ? await resolveMediaList(hotel.gallery) : [],
      };
    }),
  );

  const thumbnailImage = await resolveMediaUrl(profile.thumbnailImage);
  const heroImages = await resolveMediaList(profile.heroImages);

  return {
    ...profile,
    thumbnailImage,
    heroImages,
    majorAttractions: await Promise.all(
      profile.majorAttractions.map(async (item) => {
        const imageRef = majorAttractionImageRef(slug, item.name, item.image);
        const image = imageRef ? await resolveMediaUrl(imageRef) : "";
        return {
          ...item,
          ...(image ? { image } : {}),
        };
      }),
    ),
    packages: await Promise.all(
      itineraryCards.map(async (pkg) => ({
        slug: pkg.slug,
        destinationSlug: pkg.destinationSlug ?? pkg.slug,
        title: pkg.title,
        region: pkg.region,
        highlights: pkg.highlights,
        duration: pkg.duration,
        image: await resolveMediaUrl(pkg.image),
        alt: pkg.alt ?? pkg.title,
        inquiryName: pkg.inquiryName,
        featured: pkg.featured,
        description: pkg.description,
        ...(pkg.packagePrice !== undefined ? { packagePrice: pkg.packagePrice } : {}),
        ...(pkg.priceCurrency ? { priceCurrency: pkg.priceCurrency } : {}),
        ...(pkg.itineraryDayCount !== undefined ? { itineraryDayCount: pkg.itineraryDayCount } : {}),
      })),
    ),
    properties,
    stays: libraryStays,
    activities: await Promise.all(
      (library?.activities ?? []).map(async (activity) => ({
        ...activity,
        image: activity.image ? await resolveMediaUrl(activity.image) : undefined,
        gallery: activity.gallery?.length ? await resolveMediaList(activity.gallery) : [],
      })),
    ),
  };
}

export async function listDestinationProfilesPublic() {
  const profiles = listDestinationProfiles().filter((item) => isLive(item));
  return Promise.all(
    profiles.map(async (profile) => {
      const thumbnailImage = await resolveMediaUrl(profile.thumbnailImage);
      return {
        slug: profile.slug,
        name: profile.name,
        destinationType: profile.destinationType,
        vibes: profile.vibes,
        recommendedDuration: profile.recommendedDuration,
        featured: profile.featured,
        thumbnailImage,
        description: profile.description,
      };
    }),
  );
}

export async function listFeaturedDestinationProfilesPublic() {
  const featured = listFeaturedDestinationProfiles();
  return Promise.all(
    featured.map(async (profile) => {
      const thumbnailImage = await resolveMediaUrl(profile.thumbnailImage);
      return {
        slug: profile.slug,
        name: profile.name,
        destinationType: profile.destinationType,
        vibes: profile.vibes,
        recommendedDuration: profile.recommendedDuration,
        thumbnailImage,
        description: profile.description,
      };
    }),
  );
}

export function getInquiryDestinationNamesFromProfiles() {
  return new Set(
    listDestinationProfiles()
      .map((item) => item.inquiryName)
      .filter(Boolean),
  );
}

export async function saveDestinationProfiles(body) {
  if (!body || typeof body !== "object") {
    return { error: "Invalid payload.", status: 400 };
  }
  const input = Array.isArray(body.destinations) ? body.destinations : null;
  if (!input) {
    return { error: "destinations array is required.", status: 400 };
  }

  const normalized = [];
  for (let i = 0; i < input.length; i += 1) {
    const profile = normalizeDestinationProfile(input[i]);
    const err = validateProfile(profile, i);
    if (err) return { error: err, status: 400 };
    normalized.push(profile);
  }

  const slugs = new Set();
  for (const profile of normalized) {
    if (slugs.has(profile.slug)) {
      return { error: `Duplicate slug: ${profile.slug}`, status: 400 };
    }
    slugs.add(profile.slug);
  }

  const payload = { destinations: normalized };
  cached = payload;
  await setSiteConfig("destination_profiles", payload);
  try {
    writeFileSync(dataPath, `${JSON.stringify(payload, null, 2)}\n`);
  } catch {
    // Vercel: DB only
  }
  return { destinations: getRawDestinationProfiles().destinations, status: 200 };
}

/** Ensure every catalog place has a matching profile stub (admin migration helper). */
export function mergeProfilesWithCatalogStubs(profiles) {
  const bySlug = new Map(profiles.map((item) => [item.slug, item]));
  const places = getCatalogDocument().places ?? [];

  for (const place of places) {
    const slug = String(place.slug ?? "").trim();
    if (!slug || bySlug.has(slug)) continue;
    bySlug.set(
      slug,
      normalizeDestinationProfile({
        slug,
        name: place.inquiryName ?? slug,
        inquiryName: place.inquiryName,
        featured: Boolean(place.featured),
        thumbnailImage: place.image,
        heroImages: place.gallery,
        description: place.description ?? "",
        recommendedDuration: place.duration,
      }),
    );
  }

  return [...bySlug.values()].sort((a, b) => a.name.localeCompare(b.name));
}

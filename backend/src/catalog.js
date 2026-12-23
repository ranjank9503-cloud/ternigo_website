import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getSiteConfig, setSiteConfig } from "./siteConfig.js";
import { resolveMediaUrl } from "./mediaUrls.js";
import { normalizePrice } from "./itineraryMeta.js";
import { normalizePackagePriceSource } from "./packagePricing.js";
import { isFeaturedOnHome, isLive } from "./publish.js";
import { normalizePlaceThemes } from "./travelThemes.js";

const PACKAGE_PRICE_BASIS = new Set(["single", "couple", "group"]);

function normalizeDurationCount(value) {
  if (value === undefined || value === null || value === "") return undefined;
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < 0) return undefined;
  return n;
}

function normalizePackagePriceBasis(value) {
  const v = String(value ?? "").trim().toLowerCase();
  return PACKAGE_PRICE_BASIS.has(v) ? v : undefined;
}

const catalogPath = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "catalog.json");

let cached;

function loadCatalogFromFile() {
  return JSON.parse(readFileSync(catalogPath, "utf8"));
}

function loadCatalog() {
  if (!cached) {
    cached = loadCatalogFromFile();
  }
  return cached;
}

export function getCatalogDocument() {
  return loadCatalog();
}

export async function hydrateCatalogCache() {
  const fromDb = await getSiteConfig("catalog");
  if (fromDb && typeof fromDb === "object") {
    cached = fromDb;
    return;
  }
  cached = loadCatalogFromFile();
}

export function clearCatalogCache() {
  cached = undefined;
}

export function getRawCatalog() {
  const data = loadCatalog();
  return {
    places: data.places.map((place) => ({ ...place })),
    travelStyles: [...data.travelStyles],
    durations: [...data.durations],
  };
}

function slugify(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function validatePlace(place, index) {
  const inquiryName = String(place.inquiryName ?? "").trim();
  if (!inquiryName) {
    return `Place #${index + 1}: inquiry name is required.`;
  }
  const slug = String(place.slug ?? "").trim() || slugify(inquiryName);
  if (!slug) {
    return `Place #${index + 1}: slug is required.`;
  }
  return null;
}

export async function saveCatalog(body) {
  if (!body || typeof body !== "object") {
    return { error: "Invalid catalog payload.", status: 400 };
  }

  const places = Array.isArray(body.places) ? body.places : null;
  const travelStyles = Array.isArray(body.travelStyles) ? body.travelStyles : null;
  const durations = Array.isArray(body.durations) ? body.durations : null;

  if (!places || !travelStyles || !durations) {
    return { error: "places, travelStyles, and durations arrays are required.", status: 400 };
  }

  const normalizedPlaces = places.map((place, index) => {
    const error = validatePlace(place, index);
    if (error) {
      return { error, status: 400 };
    }
    const inquiryName = String(place.inquiryName).trim();
    const slug = String(place.slug ?? "").trim() || slugify(inquiryName);
    const destinationSlug =
      String(place.destinationSlug ?? place.slug ?? slug).trim() || slug;
    return {
      slug,
      inquiryName,
      destinationSlug,
      featured: Boolean(place.featured),
      live: place.live !== false,
      ...(place.title ? { title: String(place.title).trim() } : {}),
      ...(place.region ? { region: String(place.region).trim() } : {}),
      ...(place.highlights ? { highlights: String(place.highlights).trim() } : {}),
      ...(place.duration ? { duration: String(place.duration).trim() } : {}),
      ...(normalizeDurationCount(place.durationNights) !== undefined
        ? { durationNights: normalizeDurationCount(place.durationNights) }
        : {}),
      ...(normalizeDurationCount(place.durationDays) !== undefined
        ? { durationDays: normalizeDurationCount(place.durationDays) }
        : {}),
      ...(normalizePackagePriceBasis(place.packagePriceBasis)
        ? { packagePriceBasis: normalizePackagePriceBasis(place.packagePriceBasis) }
        : {}),
      ...(place.image ? { image: String(place.image).trim() } : {}),
      ...(Array.isArray(place.gallery)
        ? { gallery: place.gallery.map((u) => String(u).trim()).filter(Boolean) }
        : {}),
      ...(place.alt ? { alt: String(place.alt).trim() } : {}),
      ...(place.description ? { description: String(place.description).trim() } : {}),
      ...(normalizePrice(place.packagePrice) !== undefined
        ? { packagePrice: normalizePrice(place.packagePrice) }
        : {}),
      ...(normalizePackagePriceSource(place.packagePriceSource) === "itinerary"
        ? { packagePriceSource: "itinerary" }
        : {}),
      ...(place.priceCurrency
        ? { priceCurrency: String(place.priceCurrency).trim().toUpperCase() }
        : {}),
      ...(Array.isArray(place.themes) ? { themes: place.themes } : {}),
    };
  });

  for (const item of normalizedPlaces) {
    if (item.error) return item;
  }

  const slugs = new Set();
  for (const place of normalizedPlaces) {
    if (slugs.has(place.slug)) {
      return { error: `Duplicate slug: ${place.slug}`, status: 400 };
    }
    slugs.add(place.slug);
  }

  const normalizedStyles = travelStyles.map((s) => String(s).trim()).filter(Boolean);
  const normalizedDurations = durations.map((d) => String(d).trim()).filter(Boolean);
  if (!normalizedStyles.length || !normalizedDurations.length) {
    return { error: "At least one travel style and duration is required.", status: 400 };
  }

  const validThemeNames = new Set(normalizedStyles);
  for (const place of normalizedPlaces) {
    const themes = normalizePlaceThemes(place.themes, validThemeNames);
    if (themes.length) place.themes = themes;
    else delete place.themes;
  }

  const payload = {
    places: normalizedPlaces,
    travelStyles: normalizedStyles,
    durations: normalizedDurations,
  };

  cached = payload;
  await setSiteConfig("catalog", payload);
  try {
    writeFileSync(catalogPath, `${JSON.stringify(payload, null, 2)}\n`);
  } catch {
    // Read-only filesystem (e.g. Vercel) — Postgres is source of truth.
  }
  return { catalog: getRawCatalog(), status: 200 };
}

export function getCatalog() {
  const { places, travelStyles, durations } = loadCatalog();

  const featuredPackages = places
    .filter((place) => isFeaturedOnHome(place))
    .map((place) => ({
      slug: place.slug,
      destinationSlug: place.destinationSlug ?? place.slug,
      title: place.title,
      region: place.region,
      highlights: place.highlights,
      duration: place.duration,
      ...(normalizeDurationCount(place.durationDays) !== undefined
        ? { durationDays: normalizeDurationCount(place.durationDays) }
        : {}),
      ...(normalizeDurationCount(place.durationNights) !== undefined
        ? { durationNights: normalizeDurationCount(place.durationNights) }
        : {}),
      ...(normalizePackagePriceBasis(place.packagePriceBasis)
        ? { packagePriceBasis: normalizePackagePriceBasis(place.packagePriceBasis) }
        : {}),
      image: place.image,
      alt: place.alt,
      inquiryName: place.inquiryName,
      ...(normalizePrice(place.packagePrice) !== undefined
        ? { packagePrice: normalizePrice(place.packagePrice) }
        : {}),
      ...(place.priceCurrency
        ? { priceCurrency: String(place.priceCurrency).trim().toUpperCase() }
        : {}),
    }));

  const inquiryDestinations = places
    .filter((place) => isLive(place))
    .map((place) => ({
      slug: place.slug,
      name: place.inquiryName,
      featured: Boolean(place.featured),
      destinationSlug: place.destinationSlug ?? place.slug,
    }));

  return {
    featuredPackages,
    /** @deprecated use featuredPackages */
    featuredDestinations: featuredPackages,
    inquiryDestinations,
    travelStyles: [...travelStyles],
    durations: [...durations],
  };
}

export async function getPublicCatalog() {
  const raw = getCatalog();
  const featuredPackages = await Promise.all(
    raw.featuredPackages.map(async (place) => ({
      ...place,
      image: await resolveMediaUrl(place.image),
    })),
  );
  return {
    ...raw,
    featuredPackages,
    featuredDestinations: featuredPackages,
  };
}

export function getInquiryDestinationNames() {
  return new Set(
    loadCatalog()
      .places.filter((place) => isLive(place))
      .map((place) => place.inquiryName),
  );
}

export function getTravelStyleNames() {
  return new Set(loadCatalog().travelStyles);
}

export function getDurationNames() {
  return new Set(loadCatalog().durations);
}

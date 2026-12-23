import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getCatalogDocument } from "./catalog.js";
import { resolveTravelThemeBySlug } from "./travelThemes.js";
import { getSiteConfig, setSiteConfig } from "./siteConfig.js";
import { resolveMediaUrl, resolveMediaList } from "./mediaUrls.js";
import { normalizePrice } from "./itineraryMeta.js";
import { normalizeActivity, normalizeRouteStop, normalizeSegment, parseTemplateEntry } from "./itineraryMeta.js";
import { isLive } from "./publish.js";
import { resolveCatalogPlacePackagePrice } from "./packagePricing.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const templatesPath = join(dataDir, "itinerary-templates.json");

const DEFAULT_HERO =
  "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&q=80";

let templatesCache;

function loadTemplatesFromFile() {
  return JSON.parse(readFileSync(templatesPath, "utf8"));
}

function loadTemplates() {
  if (!templatesCache) {
    templatesCache = loadTemplatesFromFile();
  }
  return templatesCache;
}

export async function hydrateTemplatesCache() {
  const fromDb = await getSiteConfig("itinerary_templates");
  if (fromDb && typeof fromDb === "object") {
    templatesCache = fromDb;
    return;
  }
  templatesCache = loadTemplatesFromFile();
}

export function clearTemplatesCache() {
  templatesCache = undefined;
}

export function getItineraryTemplates() {
  const templates = loadTemplates();
  return JSON.parse(JSON.stringify(templates));
}

function validateTemplateDay(day, index) {
  const title = String(day?.title ?? "").trim();
  if (!title) {
    return `Day #${index + 1}: title is required.`;
  }
  return null;
}

export function normalizeItineraryTemplateBody(body) {
  const parsed = parseTemplateEntry(body);
  const inputDays = Array.isArray(body) ? body : parsed.days;

  if (!Array.isArray(inputDays) || !inputDays.length) {
    return { error: "At least one itinerary day is required.", status: 400 };
  }

  const normalized = [];
  for (let i = 0; i < inputDays.length; i += 1) {
    const err = validateTemplateDay(inputDays[i], i);
    if (err) return { error: err, status: 400 };

    const day = inputDays[i];
    normalized.push({
      title: String(day.title).trim(),
      summary: String(day.summary ?? "").trim(),
      ...(day.segmentId ? { segmentId: String(day.segmentId).trim() } : {}),
      ...(day.image ? { image: String(day.image).trim() } : {}),
      ...(Array.isArray(day.gallery)
        ? { gallery: day.gallery.map((u) => String(u).trim()).filter(Boolean) }
        : {}),
      activities: Array.isArray(day.activities)
        ? day.activities.map((activity) => normalizeActivity(activity))
        : [],
    });
  }

  const segments = [];
  const segmentInput = Array.isArray(body?.segments) ? body.segments : parsed.segments;
  for (let i = 0; i < segmentInput.length; i += 1) {
    const result = normalizeSegment(segmentInput[i], i);
    if (result.error) return { error: result.error, status: 400 };
    segments.push(result.value);
  }

  const route = [];
  const routeInput = Array.isArray(body?.route) ? body.route : parsed.route;
  for (let i = 0; i < routeInput.length; i += 1) {
    const result = normalizeRouteStop(routeInput[i], i);
    if (result.error) return { error: result.error, status: 400 };
    route.push(result.value);
  }

  const tripIncludes = String(body?.tripIncludes ?? parsed.tripIncludes ?? "").trim();
  const tripExcludes = String(body?.tripExcludes ?? parsed.tripExcludes ?? "").trim();
  const tripNotes = String(body?.tripNotes ?? parsed.tripNotes ?? "").trim();

  const template = {
    days: normalized,
    segments,
    route,
    tripIncludes,
    tripExcludes,
    tripNotes,
  };

  return { template, status: 200 };
}

export async function saveItineraryForSlug(slug, body) {
  const key = String(slug ?? "").trim();
  if (!key) {
    return { error: "Slug is required.", status: 400 };
  }

  const normalized = normalizeItineraryTemplateBody(body);
  if (normalized.error) {
    return { error: normalized.error, status: normalized.status };
  }

  const { template } = normalized;
  const payload = {
    days: template.days,
    ...(template.segments.length ? { segments: template.segments } : {}),
    ...(template.route.length ? { route: template.route } : {}),
    ...(template.tripIncludes ? { tripIncludes: template.tripIncludes } : {}),
    ...(template.tripExcludes ? { tripExcludes: template.tripExcludes } : {}),
    ...(template.tripNotes ? { tripNotes: template.tripNotes } : {}),
  };

  const templates = loadTemplates();
  templates[key] = payload;
  templatesCache = templates;
  await setSiteConfig("itinerary_templates", templates);
  try {
    writeFileSync(templatesPath, `${JSON.stringify(templates, null, 2)}\n`);
  } catch {
    // Vercel: DB only
  }
  return { slug: key, ...payload, status: 200 };
}

export async function deleteItinerarySlug(slug) {
  const key = String(slug ?? "").trim();
  if (!key || key === "default") {
    return { error: "Cannot delete this itinerary key.", status: 400 };
  }

  const templates = loadTemplates();
  if (!templates[key]) {
    return { error: "Itinerary not found.", status: 404 };
  }

  delete templates[key];
  templatesCache = templates;
  await setSiteConfig("itinerary_templates", templates);
  try {
    writeFileSync(templatesPath, `${JSON.stringify(templates, null, 2)}\n`);
  } catch {
    // Vercel: DB only
  }
  return { ok: true, status: 200 };
}

function loadPlaces() {
  return getCatalogDocument().places;
}

function dayIsoFromStart(startDate, dayIndex) {
  const date = new Date(`${startDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return undefined;
  date.setDate(date.getDate() + dayIndex);
  return date.toISOString().slice(0, 10);
}

export function durationToDayCount(duration) {
  if (duration === "5 - 7 Days") return 6;
  if (duration === "8 - 12 Days") return 10;
  if (duration === "14+ Days") return 14;
  const parsed = Number.parseInt(String(duration), 10);
  if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  return 6;
}

export function templateBundleForSlug(slug) {
  const templates = loadTemplates();
  const raw = templates[slug] ?? templates.default;
  return parseTemplateEntry(raw);
}

function mapTemplateActivities(sourceActivities) {
  return (Array.isArray(sourceActivities) ? sourceActivities : []).map((activity) => {
    const normalized = normalizeActivity(activity);
    if (normalized.inclusion === "optional") {
      return { ...normalized, selected: false };
    }
    return normalized;
  });
}

export function buildItinerary(slug, dayCount, startDate) {
  const count = Math.max(1, Math.min(21, Number(dayCount) || 6));
  const bundle = templateBundleForSlug(slug);
  const template = bundle.days;
  const days = [];
  const validStart =
    typeof startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(startDate) ? startDate : null;

  for (let i = 0; i < count; i += 1) {
    const source = template[i % template.length];
    const cycle = Math.floor(i / template.length);
    const title =
      cycle > 0 && !source.title.toLowerCase().includes("departure")
        ? `${source.title} · Extended`
        : source.title;

    days.push({
      dayNumber: i + 1,
      date: validStart ? dayIsoFromStart(validStart, i) : undefined,
      title,
      summary: source.summary,
      ...(source.segmentId ? { segmentId: source.segmentId } : {}),
      ...(source.image ? { image: source.image } : {}),
      ...(source.gallery?.length ? { gallery: [...source.gallery] } : {}),
      activities: mapTemplateActivities(source.activities),
      customRequests: [],
    });
  }

  if (count > 1) {
    const last = days[count - 1];
    const sourceDay = template[(count - 1) % template.length];
    const departureDay =
      last.title.toLowerCase().includes("departure") ||
      String(sourceDay?.title ?? "").toLowerCase().includes("departure");

    if (!departureDay) {
      last.title = "Departure";
      last.summary =
        last.summary?.trim() || "Checkout and transfer — timing aligned with your flight.";
    }

    const hasMeaningfulActivity = last.activities.some(
      (a) => Boolean(String(a.title ?? "").trim()) || a.itemType === "hotel" || a.leisure,
    );

    if (!hasMeaningfulActivity) {
      last.activities = [
        {
          time: "Morning",
          timeSlot: "morning",
          title: "Private airport transfer",
          inclusion: "included",
        },
      ];
    } else if (departureDay) {
      const hasTransfer = last.activities.some((a) =>
        /airport|transfer|checkout/i.test(String(a.title ?? "")),
      );
      if (!hasTransfer) {
        last.activities.push({
          time: "Morning",
          timeSlot: "morning",
          title: "Private airport transfer",
          inclusion: "included",
        });
      }
    }
  }

  return {
    segments: bundle.segments,
    route: bundle.route,
    tripIncludes: bundle.tripIncludes,
    tripExcludes: bundle.tripExcludes,
    tripNotes: bundle.tripNotes,
    days,
  };
}

async function resolveDayMedia(day) {
  const activities = await Promise.all(
    (day.activities ?? []).map(async (activity) => ({
      ...activity,
      ...(activity.image ? { image: await resolveMediaUrl(activity.image) } : {}),
      ...(activity.gallery?.length
        ? { gallery: await resolveMediaList(activity.gallery) }
        : {}),
    })),
  );
  return {
    ...day,
    ...(day.image ? { image: await resolveMediaUrl(day.image) } : {}),
    ...(day.gallery?.length ? { gallery: await resolveMediaList(day.gallery) } : {}),
    activities,
  };
}

/** Resolve S3 keys and refresh signed URLs on itinerary days (bookings, shared links). */
export async function resolveItineraryDaysMedia(days) {
  if (!Array.isArray(days)) return [];
  return Promise.all(days.map((day) => resolveDayMedia(day)));
}

export async function buildItineraryPublic(slug, dayCount, startDate) {
  const built = buildItinerary(slug, dayCount, startDate);
  return {
    segments: built.segments,
    route: built.route,
    tripIncludes: built.tripIncludes,
    tripExcludes: built.tripExcludes,
    tripNotes: built.tripNotes,
    days: await Promise.all(built.days.map((day) => resolveDayMedia(day))),
  };
}

export async function getDestinationBySlugPublic(slug) {
  const place = loadPlaces().find((item) => item.slug === slug);
  if (!place || !isLive(place)) return null;
  const destination = getDestinationBySlug(slug);
  if (!destination) return null;
  return {
    ...destination,
    image: await resolveMediaUrl(destination.image),
    gallery: await resolveMediaList(destination.gallery),
  };
}

export async function listDestinationsPublic({ themeSlug } = {}) {
  const { travelStyles } = getCatalogDocument();
  let themeName;
  if (themeSlug) {
    themeName = resolveTravelThemeBySlug(themeSlug, travelStyles);
    if (!themeName) return { error: "Theme not found.", status: 404 };
  }

  let places = loadPlaces().filter((place) => isLive(place));
  if (themeName) {
    places = places.filter(
      (place) => Array.isArray(place.themes) && place.themes.includes(themeName),
    );
  }

  const packages = await Promise.all(places.map((place) => getDestinationBySlugPublic(place.slug)));
  const filtered = packages.filter(Boolean);
  if (themeName) {
    return { packages: filtered, theme: themeName, status: 200 };
  }
  return { packages: filtered, status: 200 };
}

function itineraryDayCountForSlug(slug) {
  const bundle = templateBundleForSlug(slug);
  const count = Array.isArray(bundle.days) ? bundle.days.length : 0;
  return count > 0 ? count : undefined;
}

export function getDestinationBySlug(slug) {
  const place = loadPlaces().find((item) => item.slug === slug);
  if (!place) {
    return null;
  }

  const itineraryDayCount = itineraryDayCountForSlug(place.slug);

  const destinationSlug = String(place.destinationSlug ?? place.slug).trim() || place.slug;

  return {
    slug: place.slug,
    destinationSlug,
    inquiryName: place.inquiryName,
    featured: Boolean(place.featured),
    live: isLive(place),
    title: place.title ?? `${place.inquiryName} Journey`,
    region: place.region ?? "Curated Escape",
    highlights: place.highlights ?? "Personalised experiences with Ternigo experts.",
    duration: place.duration ?? "Tailored to you",
    ...(place.durationNights != null ? { durationNights: Number(place.durationNights) } : {}),
    ...(place.durationDays != null ? { durationDays: Number(place.durationDays) } : {}),
    ...(place.packagePriceBasis ? { packagePriceBasis: place.packagePriceBasis } : {}),
    image: place.image ?? DEFAULT_HERO,
    alt: place.alt ?? `${place.inquiryName} travel`,
    gallery: Array.isArray(place.gallery) ? [...place.gallery] : [],
    description:
      place.description ??
      `Build a personalised ${place.inquiryName} itinerary day by day, add special requests on any date, and confirm your journey with our team.`,
    ...(() => {
      const bundle = templateBundleForSlug(place.slug);
      const resolved = resolveCatalogPlacePackagePrice(place, bundle.days);
      return resolved !== undefined ? { packagePrice: resolved } : {};
    })(),
    ...(String(place.packagePriceSource ?? "").trim().toLowerCase() === "itinerary"
      ? { packagePriceSource: "itinerary" }
      : {}),
    ...(place.priceCurrency ? { priceCurrency: String(place.priceCurrency).trim().toUpperCase() } : {}),
    ...(itineraryDayCount !== undefined ? { itineraryDayCount } : {}),
    ...(Array.isArray(place.themes) && place.themes.length ? { themes: [...place.themes] } : {}),
  };
}

export function listDestinations() {
  return loadPlaces().map((place) => getDestinationBySlug(place.slug));
}

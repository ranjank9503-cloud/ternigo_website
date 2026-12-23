import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getSiteConfig, setSiteConfig } from "./siteConfig.js";

const dataPath = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "page-seo.json");
const SITE_CONFIG_KEY = "page_seo";

/** @type {readonly { key: string; path: string; label: string; defaultTitle: string; defaultDescription: string }[]} */
export const PAGE_SEO_REGISTRY = Object.freeze([
  {
    key: "global",
    path: "/*",
    label: "Site default (fallback)",
    defaultTitle: "Ternigo Trips — Explore Beyond",
    defaultDescription:
      "Personalised journeys, thoughtfully planned around you. The convenience of smart technology combined with the confidence of travel experts.",
  },
  {
    key: "home",
    path: "/",
    label: "Homepage",
    defaultTitle: "Ternigo Trips — Explore Beyond",
    defaultDescription:
      "Personalised journeys, thoughtfully planned around you. The convenience of smart technology combined with the confidence of travel experts.",
  },
  {
    key: "destinations",
    path: "/destinations",
    label: "Destinations listing",
    defaultTitle: "Destinations — Ternigo Trips",
    defaultDescription:
      "Explore destination guides, handpicked stays and experiences, and bookable itineraries with Ternigo.",
  },
  {
    key: "packages",
    path: "/packages",
    label: "Packages listing",
    defaultTitle: "Travel packages — Ternigo Trips",
    defaultDescription:
      "Browse curated travel packages by destination and style. Review day-by-day itineraries and book with Ternigo experts.",
  },
  {
    key: "plan",
    path: "/plan",
    label: "Trip planner",
    defaultTitle: "Plan your trip — Ternigo",
    defaultDescription:
      "Chat with Ternigo to narrow destinations on the map and build a curated itinerary.",
  },
  {
    key: "faq",
    path: "/faq",
    label: "FAQ",
    defaultTitle: "FAQ — Ternigo Trips",
    defaultDescription:
      "Answers to common questions about booking, payments, and travel with Ternigo.",
  },
  {
    key: "privacy",
    path: "/privacy",
    label: "Privacy policy",
    defaultTitle: "Privacy Policy — Ternigo Trips",
    defaultDescription:
      "How Tourvana Trips Private Limited (Ternigo) collects, uses, and protects your personal information.",
  },
  {
    key: "terms",
    path: "/terms",
    label: "Terms & conditions",
    defaultTitle: "Terms & Conditions — Ternigo Trips",
    defaultDescription:
      "Terms and conditions for using Ternigo (Tourvana Trips Private Limited) travel services and platform.",
  },
  {
    key: "cancellation-refund",
    path: "/cancellation-refund",
    label: "Cancellation & refund",
    defaultTitle: "Cancellation & Refund Policy — Ternigo Trips",
    defaultDescription:
      "Cancellation, refund, and Ternigo Wallet terms for bookings with Tourvana Trips Private Limited.",
  },
  {
    key: "login",
    path: "/login",
    label: "Login",
    defaultTitle: "Sign in — Ternigo",
    defaultDescription: "Sign in to your Ternigo account to view trips, wallet, and notifications.",
  },
  {
    key: "signup",
    path: "/signup",
    label: "Sign up",
    defaultTitle: "Create account — Ternigo",
    defaultDescription: "Create your Ternigo account to save trips, get updates, and book faster.",
  },
]);

const REGISTRY_BY_KEY = new Map(PAGE_SEO_REGISTRY.map((entry) => [entry.key, entry]));

let cached;

function loadFromFile() {
  try {
    return JSON.parse(readFileSync(dataPath, "utf8"));
  } catch {
    return { overrides: {} };
  }
}

function loadDocument() {
  if (!cached) {
    cached = loadFromFile();
  }
  return cached;
}

export async function hydratePageSeoCache() {
  const fromDb = await getSiteConfig(SITE_CONFIG_KEY);
  if (fromDb && typeof fromDb === "object" && fromDb.overrides && typeof fromDb.overrides === "object") {
    cached = { overrides: { ...fromDb.overrides } };
    return;
  }
  cached = loadFromFile();
}

export function clearPageSeoCache() {
  cached = undefined;
}

function stripHtmlForMeta(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return "";
  if (!/<[a-z]/i.test(trimmed)) return trimmed;
  return trimmed
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p>\s*/gi, " ")
    .replace(/<\/li>\s*/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeOverride(raw) {
  if (!raw || typeof raw !== "object") return null;
  const title = String(raw.title ?? "").trim();
  const description = String(raw.description ?? "").trim();
  const ogTitle = String(raw.ogTitle ?? "").trim();
  const ogDescription = String(raw.ogDescription ?? "").trim();
  const noIndex = raw.noIndex === true;
  if (!title && !description && !ogTitle && !ogDescription && !noIndex) return null;
  const out = {};
  if (title) out.title = title;
  if (description) out.description = description;
  if (ogTitle) out.ogTitle = ogTitle;
  if (ogDescription) out.ogDescription = ogDescription;
  if (noIndex) out.noIndex = true;
  return out;
}

function resolveForKey(key) {
  const entry = REGISTRY_BY_KEY.get(key);
  if (!entry) return null;

  const overrides = loadDocument().overrides ?? {};
  const raw = overrides[key];
  const override = normalizeOverride(raw) ?? {};

  const title = override.title || entry.defaultTitle;
  const description = stripHtmlForMeta(override.description || entry.defaultDescription);
  const ogTitle = override.ogTitle || title;
  const ogDescription = stripHtmlForMeta(override.ogDescription || override.description || entry.defaultDescription);

  return {
    key: entry.key,
    path: entry.path,
    title,
    description,
    ogTitle,
    ogDescription,
    noIndex: override.noIndex === true,
  };
}

export function getPageSeoPublic() {
  const pages = {};
  for (const entry of PAGE_SEO_REGISTRY) {
    const resolved = resolveForKey(entry.key);
    if (resolved) pages[entry.key] = resolved;
  }
  return { pages };
}

export function getPageSeoAdmin() {
  const overrides = loadDocument().overrides ?? {};
  const pages = PAGE_SEO_REGISTRY.map((entry) => {
    const raw = overrides[entry.key] ?? {};
    const resolved = resolveForKey(entry.key);
    return {
      key: entry.key,
      path: entry.path,
      label: entry.label,
      defaultTitle: entry.defaultTitle,
      defaultDescription: entry.defaultDescription,
      title: String(raw.title ?? "").trim(),
      description: String(raw.description ?? "").trim(),
      ogTitle: String(raw.ogTitle ?? "").trim(),
      ogDescription: String(raw.ogDescription ?? "").trim(),
      noIndex: raw.noIndex === true,
      effectiveTitle: resolved?.title ?? entry.defaultTitle,
      effectiveDescription: resolved?.description ?? entry.defaultDescription,
    };
  });
  return { pages };
}

function validateSaveBody(body) {
  const raw = body?.overrides;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return "Expected { overrides: { [pageKey]: { ... } } }.";
  }
  for (const [key, value] of Object.entries(raw)) {
    if (!REGISTRY_BY_KEY.has(key)) {
      return `Unknown page key: ${key}`;
    }
    if (value !== null && (typeof value !== "object" || Array.isArray(value))) {
      return `Invalid override for ${key}.`;
    }
    const title = String(value?.title ?? "").trim();
    const description = String(value?.description ?? "").trim();
    const ogDescription = String(value?.ogDescription ?? "").trim();
    if (title.length > 120) return `${key}: title is too long (max 120).`;
    if (stripHtmlForMeta(description).length > 320) {
      return `${key}: meta description is too long (max 320 characters of plain text).`;
    }
    if (ogDescription && stripHtmlForMeta(ogDescription).length > 320) {
      return `${key}: Open Graph description is too long (max 320 characters of plain text).`;
    }
    if (description.length > 6000) return `${key}: meta description HTML is too large.`;
  }
  return null;
}

export async function savePageSeo(body) {
  const error = validateSaveBody(body);
  if (error) {
    return { error, status: 400 };
  }

  const nextOverrides = {};
  for (const entry of PAGE_SEO_REGISTRY) {
    const normalized = normalizeOverride(body.overrides?.[entry.key]);
    if (normalized) nextOverrides[entry.key] = normalized;
  }

  const document = { overrides: nextOverrides };
  cached = document;

  try {
    writeFileSync(dataPath, `${JSON.stringify(document, null, 2)}\n`, "utf8");
  } catch (err) {
    console.warn("page-seo file write failed", err);
  }

  const persisted = await setSiteConfig(SITE_CONFIG_KEY, document);
  if (!persisted) {
    console.warn("page-seo: DATABASE_URL not set; saved to local file only.");
  }

  return { seo: getPageSeoAdmin() };
}
import { getPublicCatalog } from "../catalog.js";
import { listPackagesPublic } from "../packages.js";
import { durationToDayCount } from "../packages.js";
import { packageMatchesBudgetBand } from "./budget.js";
import { attachMapPinToCandidate } from "./mapPins.js";
import { vibeById } from "./vibes.js";

const STYLE_KEYWORDS = [
  { re: /\b(honeymoon|couple|romantic|anniversary)\b/i, theme: "Couple / Honeymoon" },
  { re: /\b(family|kids|children)\b/i, theme: "Family Vacation" },
  { re: /\b(adventure|trek|hike|diving)\b/i, theme: "Experience Seeker" },
  { re: /\b(first\s*time|beginner)\b/i, theme: "First-Time International" },
  { re: /\b(luxury|premium|5\s*star)\b/i, theme: "Luxury" },
];

function tokenize(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function haystackForPackage(pkg) {
  return [
    pkg.slug,
    pkg.destinationSlug,
    pkg.inquiryName,
    pkg.title,
    pkg.region,
    pkg.highlights,
    ...(pkg.themes ?? []),
  ]
    .join(" ")
    .toLowerCase();
}

const BEACH_DESTINATION_SLUGS = new Set([
  "bali",
  "goa",
  "maldives",
  "thailand",
  "vietnam",
  "sri-lanka",
]);

function scorePackage(pkg, text, preferredTheme) {
  const hay = haystackForPackage(pkg);
  const tokens = tokenize(text);
  let score = 0;
  const reasons = [];

  if (/\bbeach|beaches|island|coast|sea\b/i.test(text)) {
    const slug = pkg.slug ?? pkg.destinationSlug;
    if (BEACH_DESTINATION_SLUGS.has(slug)) {
      score += 22;
      reasons.push("Beach & islands");
    }
  }

  if (pkg.slug && text.includes(pkg.slug)) {
    score += 40;
    reasons.push(`Matches ${pkg.inquiryName ?? pkg.title}`);
  }

  const inquiry = String(pkg.inquiryName ?? "").toLowerCase();
  if (inquiry && text.includes(inquiry)) {
    score += 35;
    if (!reasons.length) reasons.push(`Matches ${pkg.inquiryName}`);
  }

  for (const token of tokens) {
    if (token.length < 3) continue;
    if (hay.includes(token)) score += 4;
  }

  if (preferredTheme && Array.isArray(pkg.themes) && pkg.themes.includes(preferredTheme)) {
    score += 12;
    reasons.push(`${preferredTheme} style`);
  }

  if (pkg.featured) score += 2;

  return { score, reasons: [...new Set(reasons)] };
}

export function inferThemeFromText(text) {
  for (const { re, theme } of STYLE_KEYWORDS) {
    if (re.test(text)) return theme;
  }
  return undefined;
}

export function inferTravelersFromText(text) {
  const lower = String(text ?? "").toLowerCase();
  if (/\b(solo|alone|just me|by myself)\b/.test(lower)) return 1;
  if (
    /\b(wife|husband|partner|spouse|fiancé|fiancee|girlfriend|boyfriend)\b/.test(lower) ||
    /\b(couple|honeymoon|anniversary|two of us|with my)\b/.test(lower) ||
    /\bromantic\b/.test(lower)
  ) {
    return 2;
  }
  const group = lower.match(/\b(\d{1,2})\s*(people|persons|travellers|travelers|pax|friends)\b/);
  if (group) {
    const n = Number.parseInt(group[1], 10);
    if (n > 0 && n <= 99) return n;
  }
  return undefined;
}

export function inferDayCountFromText(text) {
  const nights = text.match(/\b(\d{1,2})\s*nights?\b/i);
  if (nights) {
    const n = Number.parseInt(nights[1], 10);
    if (n > 0) return Math.min(21, n + 1);
  }
  const days = text.match(/\b(\d{1,2})\s*days?\b/i);
  if (days) {
    const n = Number.parseInt(days[1], 10);
    if (n > 0) return Math.min(21, n);
  }
  return undefined;
}

/**
 * When the user names a destination (e.g. "vietnam specifically"), lock that package.
 */
export function inferPackageSlugFromText(text, candidates = []) {
  const normalized = String(text ?? "").toLowerCase();
  if (!normalized.trim()) return undefined;

  for (const c of candidates) {
    const slug = String(c.packageSlug ?? "").toLowerCase();
    if (slug && normalized.includes(slug)) return slug;
    const inquiry = String(c.inquiryName ?? "").toLowerCase();
    if (inquiry.length >= 4 && normalized.includes(inquiry)) return c.packageSlug;
    const title = String(c.title ?? "").toLowerCase();
    if (title.length >= 4 && normalized.includes(title.split(" ")[0])) {
      const firstWord = title.split(/\s+/)[0];
      if (firstWord.length >= 4 && normalized.includes(firstWord)) return c.packageSlug;
    }
  }

  return undefined;
}

export function inferTravelStyleFromText(text, travelStyles) {
  const lower = text.toLowerCase();
  for (const style of travelStyles) {
    if (lower.includes(style.toLowerCase())) return style;
  }
  const theme = inferThemeFromText(text);
  if (theme && travelStyles.includes(theme)) return theme;
  return undefined;
}

function toCandidate(pkg, score, reasons) {
  return attachMapPinToCandidate({
    packageSlug: pkg.slug,
    destinationSlug: pkg.destinationSlug ?? pkg.slug,
    title: pkg.title,
    inquiryName: pkg.inquiryName,
    region: pkg.region,
    highlights: pkg.highlights,
    image: pkg.image,
    alt: pkg.alt,
    packagePrice: pkg.packagePrice,
    priceCurrency: pkg.priceCurrency,
    itineraryDayCount: pkg.itineraryDayCount,
    themes: pkg.themes ?? [],
    score,
    reasons,
  });
}

/**
 * @param {{ text?: string, themeHint?: string, vibeId?: string, budgetBand?: string, limit?: number }} input
 */
export async function listAllPackageCandidates() {
  const result = await listPackagesPublic({});
  if (result.error) return [];
  return result.packages.map((pkg) => toCandidate(pkg, 0, []));
}

export async function rankPackages({
  text = "",
  themeHint,
  vibeId,
  budgetBand,
  limit = 8,
} = {}) {
  const result = await listPackagesPublic({});
  if (result.error) return { error: result.error, status: result.status ?? 500 };

  const normalized = String(text).toLowerCase();
  const vibeTheme = vibeId ? vibeById(vibeId)?.theme : undefined;
  const preferredTheme = themeHint || vibeTheme || inferThemeFromText(normalized);

  let packages = result.packages;
  if (budgetBand) {
    const filtered = packages.filter((pkg) => packageMatchesBudgetBand(pkg.packagePrice, budgetBand));
    if (filtered.length) packages = filtered;
  }

  const ranked = packages
    .map((pkg) => {
      const { score, reasons } = scorePackage(pkg, normalized, preferredTheme);
      return toCandidate(pkg, score, reasons);
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  if (!ranked.length && result.packages.length) {
    const fallback = packages.slice(0, limit).map((pkg) =>
      toCandidate(pkg, 0, ["Popular curated package"]),
    );
    return { candidates: fallback, preferredTheme };
  }

  return { candidates: ranked, preferredTheme };
}

export async function getPlannerBootstrap() {
  const catalog = await getPublicCatalog();
  const { PLANNER_VIBES } = await import("./vibes.js");
  const { BUDGET_BANDS } = await import("./budget.js");
  return {
    durations: catalog.durations ?? [],
    travelStyles: catalog.travelStyles ?? [],
    vibes: PLANNER_VIBES.map((v) => ({ id: v.id, label: v.label })),
    budgetBands: BUDGET_BANDS.map((b) => ({ id: b.id, label: b.label })),
    travelerOptions: [
      { value: "1", label: "Solo (1)" },
      { value: "2", label: "Couple (2)" },
      { value: "4", label: "Small group (4)" },
      { value: "6", label: "Group (6+)" },
    ],
  };
}

export function dayCountFromDurationLabel(label, fallback = 6) {
  if (!label) return fallback;
  return durationToDayCount(label);
}

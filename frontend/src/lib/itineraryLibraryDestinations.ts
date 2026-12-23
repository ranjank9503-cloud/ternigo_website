import type { ItineraryLibraryItem } from "@/lib/adminApi";

/** Legacy id prefixes when slug is not embedded in the id. */
const LEGACY_ID_PREFIX_TO_SLUG: Record<string, string> = {
  th: "thailand",
  eu: "europe",
  sg: "singapore",
};

export const DEFAULT_DESTINATION_SLUGS = [
  "sri-lanka",
  "maldives",
  "thailand",
  "vietnam",
  "bali",
  "europe",
  "singapore",
];

export function inferDestinationSlugFromLibraryId(
  id: string,
  knownSlugs: string[] = [],
): string {
  const normalizedId = String(id ?? "").trim().toLowerCase();
  if (!normalizedId) return "";

  const slugs = knownSlugs.length ? knownSlugs : DEFAULT_DESTINATION_SLUGS;
  const sorted = [...slugs].sort((a, b) => b.length - a.length);
  for (const slug of sorted) {
    const s = slug.toLowerCase();
    if (normalizedId === s || normalizedId.startsWith(`${s}-`)) {
      return slug;
    }
  }

  const prefix = normalizedId.split("-")[0];
  return LEGACY_ID_PREFIX_TO_SLUG[prefix] ?? "";
}

export function resolveLibraryItemDestinationSlug(
  item: ItineraryLibraryItem,
  knownSlugs: string[] = [],
): string {
  const explicit = String(
    item.destinationSlug ?? item.activityDetails?.destinationSlug ?? "",
  ).trim();
  if (explicit) return explicit;
  return inferDestinationSlugFromLibraryId(item.id, knownSlugs);
}

export function libraryItemMatchesDestination(
  item: ItineraryLibraryItem,
  destinationSlug: string,
  knownSlugs: string[] = [],
): boolean {
  const target = String(destinationSlug ?? "").trim();
  if (!target) return true;
  const resolved = resolveLibraryItemDestinationSlug(item, knownSlugs);
  return resolved === target;
}

export type GroupedLibraryEntry = {
  index: number;
  item: ItineraryLibraryItem;
};

export type DestinationLibrarySection = {
  slug: string;
  name: string;
  items: GroupedLibraryEntry[];
};

export function groupLibraryItemsByDestination(
  items: ItineraryLibraryItem[],
  destinations: { slug: string; name: string }[],
): { sections: DestinationLibrarySection[]; unassigned: GroupedLibraryEntry[] } {
  const knownSlugs = destinations.map((d) => d.slug);
  const buckets = new Map<string, GroupedLibraryEntry[]>();
  for (const dest of destinations) {
    buckets.set(dest.slug, []);
  }
  const unassigned: GroupedLibraryEntry[] = [];

  items.forEach((item, index) => {
    const entry = { index, item };
    const dest = resolveLibraryItemDestinationSlug(item, knownSlugs);
    if (!dest || !buckets.has(dest)) {
      unassigned.push(entry);
      return;
    }
    buckets.get(dest)!.push(entry);
  });

  const sections = destinations.map((dest) => ({
    slug: dest.slug,
    name: dest.name,
    items: buckets.get(dest.slug) ?? [],
  }));

  return { sections, unassigned };
}

export function filterLibraryForDestination(
  items: ItineraryLibraryItem[],
  destinationSlug: string,
  knownSlugs: string[] = [],
): ItineraryLibraryItem[] {
  const target = String(destinationSlug ?? "").trim();
  if (!target) return items;
  return items.filter((item) => libraryItemMatchesDestination(item, target, knownSlugs));
}

type CatalogPlaceRef = { slug: string; destinationSlug?: string; inquiryName?: string };

/** Map a package slug (or destination slug) to the library destination key. */
export function resolvePackageDestinationSlug(
  packageOrSlug: string,
  places: CatalogPlaceRef[] = [],
): string {
  const key = String(packageOrSlug ?? "").trim().toLowerCase();
  if (!key) return "";

  const place = places.find((p) => String(p.slug ?? "").trim().toLowerCase() === key);
  if (place) {
    const dest = String(place.destinationSlug ?? place.slug ?? "").trim();
    return dest || place.slug;
  }

  return key;
}

/** Resolve library destination from booking package slug and/or display name. */
export function resolveLibraryDestinationForBooking(
  booking: { destinationSlug?: string; destinationName?: string },
  places: CatalogPlaceRef[] = [],
): string {
  const slug = resolvePackageDestinationSlug(booking.destinationSlug ?? "", places);
  if (slug && places.some((p) => resolvePackageDestinationSlug(p.slug, places) === slug)) {
    return slug;
  }
  if (slug) return slug;

  const name = String(booking.destinationName ?? "").trim().toLowerCase();
  if (!name) return "";
  const byName = places.find(
    (p) =>
      String(p.inquiryName ?? "").trim().toLowerCase() === name ||
      String(p.slug ?? "").trim().toLowerCase().replace(/-/g, " ") === name,
  );
  if (byName) return resolvePackageDestinationSlug(byName.slug, places);
  return booking.destinationSlug?.trim() ?? "";
}

export function countHotelsAndActivities(entries: GroupedLibraryEntry[]) {
  let hotels = 0;
  let activities = 0;
  for (const { item } of entries) {
    if (item.type === "hotel") hotels += 1;
    if (item.type === "activity") activities += 1;
  }
  return { hotels, activities, total: entries.length };
}

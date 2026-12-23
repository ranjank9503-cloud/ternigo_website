const LEGACY_ID_PREFIX_TO_SLUG = {
  th: "thailand",
  eu: "europe",
  sg: "singapore",
};

const DEFAULT_DESTINATION_SLUGS = [
  "sri-lanka",
  "maldives",
  "thailand",
  "vietnam",
  "bali",
  "europe",
  "singapore",
];

/** @param {string} id @param {string[]} [knownSlugs] */
export function inferDestinationSlugFromLibraryId(id, knownSlugs = []) {
  const normalizedId = String(id ?? "").trim().toLowerCase();
  if (!normalizedId) return "";

  const slugs = knownSlugs.length ? knownSlugs : DEFAULT_DESTINATION_SLUGS;
  const sorted = [...slugs].sort((a, b) => b.length - a.length);
  for (const slug of sorted) {
    const s = String(slug).toLowerCase();
    if (normalizedId === s || normalizedId.startsWith(`${s}-`)) {
      return slug;
    }
  }

  const prefix = normalizedId.split("-")[0];
  return LEGACY_ID_PREFIX_TO_SLUG[prefix] ?? "";
}

/** @param {import("./itineraryLibrary.js").ItineraryLibraryItem | Record<string, unknown>} item @param {string[]} [knownSlugs] */
export function resolveLibraryItemDestinationSlug(item, knownSlugs = []) {
  const explicit = String(
    item?.destinationSlug ?? item?.activityDetails?.destinationSlug ?? "",
  ).trim();
  if (explicit) return explicit;
  return inferDestinationSlugFromLibraryId(String(item?.id ?? ""), knownSlugs);
}

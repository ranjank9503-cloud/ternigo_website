import type { RawCatalog } from "@/lib/adminApi";
import { parseItineraryTemplate } from "@/lib/itineraryTemplate";

export type ItineraryCloneOption = {
  slug: string;
  label: string;
  dayCount: number;
};

export function buildItineraryCloneOptions(
  catalog: RawCatalog,
  templates: Record<string, unknown>,
): ItineraryCloneOption[] {
  const nameBySlug = new Map(
    catalog.places.map((p) => [p.slug.trim(), p.inquiryName || p.title || p.slug]),
  );
  const slugs = [
    ...new Set([
      ...catalog.places.map((p) => p.slug.trim()).filter(Boolean),
      ...Object.keys(templates),
    ]),
  ];

  return slugs
    .map((slug) => ({
      slug,
      label: nameBySlug.get(slug) ?? slug,
      dayCount: parseItineraryTemplate(templates[slug] as Parameters<typeof parseItineraryTemplate>[0])
        .days.length,
    }))
    .filter((row) => row.dayCount > 0);
}

import type { DealRecord } from "@/lib/adminCrmApi";

export function selectedItinerarySummary(
  deal: Pick<DealRecord, "selectedPackageLabel" | "selectedPackageSlug" | "itineraryDayCount">,
): string | null {
  const label = deal.selectedPackageLabel?.trim();
  const slug = deal.selectedPackageSlug?.trim();
  if (!label && !slug) return null;

  const name =
    label ||
    slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const days = deal.itineraryDayCount;
  if (days && days > 0) {
    return `${name} · ${days} days`;
  }
  return name;
}

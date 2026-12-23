/** Parse legacy planner notes (`Package: slug` on its own line). */
export function packageSlugFromInquiryNotes(notes) {
  const text = String(notes ?? "");
  const match = text.match(/^Package:\s*(\S+)/im);
  return match ? match[1].trim().toLowerCase() : "";
}

import { getCatalogDocument } from "./catalog.js";

/** Map CRM deal / inquiry destination text to a catalog package slug. */
export function resolveDestinationSlugFromDeal(deal) {
  const selected = String(deal?.selectedPackageSlug ?? deal?.packageSlug ?? "").trim().toLowerCase();
  if (selected) return selected;

  const slots = deal?.tripContext?.slots ?? {};
  const fromSlots = String(slots.packageSlug ?? slots.destinationSlug ?? "").trim().toLowerCase();
  if (fromSlots) return fromSlots;

  const label = String(deal?.destinationLabel ?? "").trim().toLowerCase();
  if (!label) return "";

  const places = getCatalogDocument().places ?? [];
  for (const place of places) {
    const slug = String(place.slug ?? "").trim().toLowerCase();
    const inquiry = String(place.inquiryName ?? "").trim().toLowerCase();
    const title = String(place.title ?? "").trim().toLowerCase();
    if (slug && (slug === label || slug.replace(/-/g, " ") === label)) return slug;
    if (inquiry && inquiry === label) return slug;
    if (title && title === label) return slug;
  }
  return "";
}

export function resolveSelectedItinerary({ packageSlug, packageLabel, notes }) {
  const slug = String(packageSlug ?? "").trim().toLowerCase() || packageSlugFromInquiryNotes(notes);
  const label = String(packageLabel ?? "").trim();
  if (!slug && !label) {
    return { selectedPackageSlug: "", selectedPackageLabel: "" };
  }
  const fallbackLabel = slug
    ? slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
    : "";
  return {
    selectedPackageSlug: slug,
    selectedPackageLabel: label || fallbackLabel,
  };
}

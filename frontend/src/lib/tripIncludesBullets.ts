import { isRichHtml, plainTextFromHtml } from "@/lib/richText";
import { parseTripIncludes } from "@/lib/tripIncludes";

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Normalize inclusions/exclusions to `<ul><li>…</li></ul>` for admin rich text + traveler bullets. */
export function formatTripListAsBulletHtml(text: string | undefined): string {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return "";

  if (isRichHtml(trimmed) && /<ul[\s>]/i.test(trimmed)) {
    return trimmed;
  }

  const plain = isRichHtml(trimmed) ? plainTextFromHtml(trimmed) : trimmed;
  const items = parseTripIncludes(plain);
  if (!items.length) return trimmed;
  if (items.length === 1 && !plain.includes("\n")) return trimmed;

  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

export function normalizeImportedItineraryLists<T extends { tripIncludes?: string; tripExcludes?: string }>(
  template: T,
): T {
  return {
    ...template,
    tripIncludes: formatTripListAsBulletHtml(template.tripIncludes),
    tripExcludes: formatTripListAsBulletHtml(template.tripExcludes),
  };
}
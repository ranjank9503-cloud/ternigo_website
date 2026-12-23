import type { CatalogPlace } from "@/lib/adminApi";
import { patchPlaceDuration, type PackagePriceBasis } from "@/lib/packageCatalogMeta";

export type PdfCatalogSuggestions = {
  title?: string;
  inquiryName?: string;
  duration?: string;
  durationNights?: number;
  durationDays?: number;
  packagePrice?: number;
  packagePriceBasis?: PackagePriceBasis;
  packagePriceSource?: "manual";
  highlights?: string;
  region?: string;
};

export function applyPdfCatalogSuggestions(
  place: CatalogPlace,
  suggestions?: PdfCatalogSuggestions | null,
): CatalogPlace {
  if (!suggestions) return place;

  let next: CatalogPlace = { ...place };

  const title = String(suggestions.title ?? suggestions.inquiryName ?? "").trim();
  if (title) {
    next = { ...next, title, inquiryName: suggestions.inquiryName?.trim() || title };
  }

  if (suggestions.highlights?.trim()) {
    next = { ...next, highlights: suggestions.highlights.trim() };
  }

  if (suggestions.region?.trim()) {
    next = { ...next, region: suggestions.region.trim() };
  }

  if (suggestions.durationNights != null || suggestions.durationDays != null) {
    next = patchPlaceDuration(next, {
      ...(suggestions.durationNights != null ? { durationNights: suggestions.durationNights } : {}),
      ...(suggestions.durationDays != null ? { durationDays: suggestions.durationDays } : {}),
    });
    if (suggestions.duration?.trim()) {
      next = { ...next, duration: suggestions.duration.trim() };
    }
  }

  if (suggestions.packagePrice != null && suggestions.packagePrice > 0) {
    next = {
      ...next,
      packagePrice: suggestions.packagePrice,
      packagePriceSource: suggestions.packagePriceSource ?? "manual",
    };
  }

  if (suggestions.packagePriceBasis) {
    next = { ...next, packagePriceBasis: suggestions.packagePriceBasis };
  }

  return next;
}
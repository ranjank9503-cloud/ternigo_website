import type { CatalogPlace } from "@/lib/adminApi";

export type PackagePriceBasis = "single" | "couple" | "group";

export const PACKAGE_PRICE_BASIS_OPTIONS: {
  value: PackagePriceBasis;
  label: string;
  short: string;
}[] = [
  { value: "single", label: "1 person", short: "per person" },
  { value: "couple", label: "2 persons", short: "per couple" },
  { value: "group", label: "Multiple persons", short: "per group" },
];

export function formatPackageDuration(nights: number, days: number): string {
  const n = Math.max(0, Math.round(nights));
  const d = Math.max(1, Math.round(days));
  const nightPart = `${n} night${n === 1 ? "" : "s"}`;
  const dayPart = `${d} day${d === 1 ? "" : "s"}`;
  return `${nightPart} · ${dayPart}`;
}

export function parseLegacyDurationString(duration: string | undefined): {
  durationNights?: number;
  durationDays?: number;
} {
  const raw = String(duration ?? "").trim();
  if (!raw) return {};

  const nightMatch = raw.match(/(\d+)\s*nights?/i);
  const dayMatch = raw.match(/(\d+)\s*days?/i);

  if (nightMatch || dayMatch) {
    const durationDays = dayMatch ? Math.max(1, Number(dayMatch[1])) : undefined;
    const durationNights = nightMatch
      ? Math.max(0, Number(nightMatch[1]))
      : durationDays != null
        ? Math.max(0, durationDays - 1)
        : undefined;
    return {
      ...(durationNights != null ? { durationNights } : {}),
      ...(durationDays != null ? { durationDays } : {}),
    };
  }

  const lone = raw.match(/(\d+)/);
  if (lone) {
    const durationDays = Math.max(1, Number(lone[1]));
    return { durationDays, durationNights: Math.max(0, durationDays - 1) };
  }
  return {};
}

export function enrichCatalogPlaceDuration(place: CatalogPlace): CatalogPlace {
  if (place.durationNights != null && place.durationDays != null) {
    return {
      ...place,
      duration: formatPackageDuration(place.durationNights, place.durationDays),
    };
  }
  const parsed = parseLegacyDurationString(place.duration);
  if (parsed.durationDays == null) return place;
  const durationNights = parsed.durationNights ?? Math.max(0, parsed.durationDays - 1);
  const durationDays = parsed.durationDays;
  return {
    ...place,
    durationNights,
    durationDays,
    duration: formatPackageDuration(durationNights, durationDays),
  };
}

export function suggestedPackageDuration(dayCount: number): Pick<
  CatalogPlace,
  "duration" | "durationNights" | "durationDays"
> {
  const durationDays = Math.max(1, Math.round(dayCount));
  const durationNights = Math.max(0, durationDays - 1);
  return {
    durationNights,
    durationDays,
    duration: formatPackageDuration(durationNights, durationDays),
  };
}

export function packagePriceBasisLabel(basis: PackagePriceBasis | undefined): string {
  return (
    PACKAGE_PRICE_BASIS_OPTIONS.find((o) => o.value === basis)?.label ?? "2 persons"
  );
}

export function packagePriceBasisShort(basis: PackagePriceBasis | undefined): string {
  return (
    PACKAGE_PRICE_BASIS_OPTIONS.find((o) => o.value === (basis ?? "couple"))?.short ??
    "per couple"
  );
}

export function patchPlaceDuration(
  place: CatalogPlace,
  patch: { durationNights?: number; durationDays?: number },
): CatalogPlace {
  const durationNights =
    patch.durationNights != null
      ? Math.max(0, Math.round(patch.durationNights))
      : place.durationNights ?? 0;
  const durationDays =
    patch.durationDays != null
      ? Math.max(1, Math.round(patch.durationDays))
      : place.durationDays ?? Math.max(1, durationNights + 1);
  return {
    ...place,
    durationNights,
    durationDays,
    duration: formatPackageDuration(durationNights, durationDays),
  };
}

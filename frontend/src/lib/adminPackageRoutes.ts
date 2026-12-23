import type { CatalogPlace } from "@/lib/adminApi";

export type PackageEditorVersion = "v1" | "v2";

export function packageEditHref(
  place: CatalogPlace,
  index: number,
  version: PackageEditorVersion = "v1",
): string {
  const slug = place.slug.trim();
  const key = slug ? encodeURIComponent(slug) : `idx-${index}`;
  return `/admin/packages/${version}/${key}`;
}

export function packageNewHref(version: PackageEditorVersion = "v1"): string {
  return `/admin/packages/${version}/new`;
}

export function packageListHref(version: PackageEditorVersion = "v1"): string {
  return version === "v2" ? "/admin/packages/v2" : "/admin/packages";
}

export function resolvePackageIndex(places: CatalogPlace[], editKey: string): number {
  if (editKey === "new") return -1;
  const idxMatch = /^idx-(\d+)$/.exec(editKey);
  if (idxMatch) {
    const index = Number.parseInt(idxMatch[1], 10);
    return Number.isFinite(index) && index >= 0 && index < places.length ? index : -2;
  }
  const decoded = decodeURIComponent(editKey);
  const index = places.findIndex((p) => p.slug.trim() === decoded);
  return index >= 0 ? index : -2;
}

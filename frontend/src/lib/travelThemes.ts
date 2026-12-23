/** URL slug for a catalog travel style label (e.g. "Couple / Honeymoon" → "couple-honeymoon"). */
export function travelThemeSlug(name: string): string {
  return String(name ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s*\/\s*/g, "-")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function resolveTravelThemeBySlug(slug: string, travelStyles: string[]): string | undefined {
  const key = String(slug ?? "").trim().toLowerCase();
  if (!key) return undefined;
  return travelStyles.find((name) => travelThemeSlug(name) === key);
}

export function themePackagesHref(themeName: string): string {
  return `/packages/themes/${travelThemeSlug(themeName)}`;
}

export function packageHasTheme(pkg: { themes?: string[] }, themeName: string): boolean {
  return (pkg.themes ?? []).includes(themeName);
}

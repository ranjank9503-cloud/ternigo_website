/** URL slug for a catalog travel style label (e.g. "Couple / Honeymoon" → "couple-honeymoon"). */
export function travelThemeSlug(name) {
  return String(name ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s*\/\s*/g, "-")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function resolveTravelThemeBySlug(slug, travelStyles) {
  const key = String(slug ?? "").trim().toLowerCase();
  if (!key) return undefined;
  const styles = Array.isArray(travelStyles) ? travelStyles : [];
  return styles.find((name) => travelThemeSlug(name) === key);
}

/** @param {unknown} value @param {Set<string>} validNames */
export function normalizePlaceThemes(value, validNames) {
  if (!Array.isArray(value)) return [];
  const out = [];
  const seen = new Set();
  for (const item of value) {
    const name = String(item ?? "").trim();
    if (!name || !validNames.has(name) || seen.has(name)) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const seedPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "data",
  "destination-library-seed.json",
);

let cached;

function loadSeed() {
  if (!cached) {
    cached = JSON.parse(readFileSync(seedPath, "utf8"));
  }
  return cached;
}

export function getDestinationLibraryForSlug(slug) {
  const key = String(slug ?? "").trim();
  const entry = (loadSeed().destinations ?? []).find((item) => item.slug === key);
  if (!entry) {
    return { hotels: [], activities: [] };
  }
  return {
    hotels: Array.isArray(entry.hotels) ? entry.hotels : [],
    activities: Array.isArray(entry.activities) ? entry.activities : [],
  };
}

export function listDestinationLibrarySlugs() {
  return (loadSeed().destinations ?? []).map((item) => String(item.slug).trim()).filter(Boolean);
}

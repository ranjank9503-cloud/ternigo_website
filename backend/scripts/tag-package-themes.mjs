#!/usr/bin/env node
/**
 * Apply travel-style theme tags to catalog packages in Postgres (site_config.catalog).
 *
 *   cd backend && node scripts/tag-package-themes.mjs
 */
import dotenv from "dotenv";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { initDb, getDatabaseUrl } from "../src/db.js";
import { getSiteConfig, setSiteConfig } from "../src/siteConfig.js";
import { normalizePlaceThemes } from "../src/travelThemes.js";

const backendRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: join(backendRoot, ".env") });

const localPath = join(backendRoot, ".env.local");
try {
  const localRaw = readFileSync(localPath, "utf8");
  const local = dotenv.parse(localRaw);
  for (const [key, value] of Object.entries(local)) {
    if (value === "[SENSITIVE]" || !String(value).trim()) continue;
    if (process.env[key] === undefined) process.env[key] = value;
  }
} catch {
  // no .env.local
}

const catalogPath = join(backendRoot, "data", "catalog.json");

/** slug → theme labels (must match catalog.travelStyles) */
const THEME_TAGS_BY_SLUG = {
  vietnam: ["First-Time International", "Experience Seeker"],
  bali: ["Couple / Honeymoon", "Experience Seeker"],
  thailand: ["Experience Seeker", "Young Professional"],
  europe: ["Young Professional", "First-Time International"],
  "sri-lanka": ["Family Vacation", "Experience Seeker"],
  maldives: ["Couple / Honeymoon", "Family Vacation"],
  singapore: ["First-Time International", "Family Vacation"],
};

async function main() {
  const dbUrl = getDatabaseUrl();
  if (!dbUrl) {
    console.error(`
DATABASE_URL is not set in backend/.env or backend/.env.local.

Options:
  1) Paste your Neon (or local) URL into backend/.env.local:
       DATABASE_URL=postgresql://...

  2) Tag production via Admin API (no DATABASE_URL):
       npm run tag:package-themes:api
`);
    process.exit(1);
  }

  await initDb();

  let catalog = await getSiteConfig("catalog");
  if (!catalog || !Array.isArray(catalog.places)) {
    catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
    console.log("No catalog in DB — seeding from backend/data/catalog.json");
  }

  const validNames = new Set(
    (catalog.travelStyles ?? []).map((s) => String(s).trim()).filter(Boolean),
  );
  if (!validNames.size) {
    console.error("Catalog has no travelStyles.");
    process.exit(1);
  }

  let updated = 0;
  catalog.places = catalog.places.map((place) => {
    const slug = String(place.slug ?? "").trim();
    const tags = THEME_TAGS_BY_SLUG[slug];
    if (!tags) return place;
    const themes = normalizePlaceThemes(tags, validNames);
    if (!themes.length) return place;
    updated += 1;
    return { ...place, themes };
  });

  const ok = await setSiteConfig("catalog", catalog);
  if (!ok) {
    console.error("Failed to write catalog to site_config.");
    process.exit(1);
  }

  writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
  console.log(`Tagged ${updated} package(s) with themes in Postgres + ${catalogPath}`);
  for (const place of catalog.places) {
    if (place.themes?.length) {
      console.log(`  ${place.slug}: ${place.themes.join(", ")}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

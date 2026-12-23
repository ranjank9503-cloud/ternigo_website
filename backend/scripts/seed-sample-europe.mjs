#!/usr/bin/env node
/**
 * Push sample Europe package from backend/data/*.json into Postgres site_config.
 *
 *   cd backend
 *   npm run seed:sample-europe
 */
import dotenv from "dotenv";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { initDb, getDatabaseUrl } from "../src/db.js";
import { getSiteConfig, setSiteConfig } from "../src/siteConfig.js";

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

function isPlaceholderEnv(value) {
  if (!value || typeof value !== "string") return true;
  const trimmed = value.trim();
  if (!trimmed || trimmed === "[SENSITIVE]") return true;
  if (trimmed.length < 24) return true;
  if (!trimmed.startsWith("postgres://") && !trimmed.startsWith("postgresql://")) return true;
  try {
    new URL(trimmed.replace(/^postgresql:/, "postgres:"));
    return false;
  } catch {
    return true;
  }
}

const dataDir = join(backendRoot, "data");

function printHelp() {
  console.error(`
DATABASE_URL is not set — the seed script cannot write to Postgres.

Without DATABASE_URL, the API still loads sample Europe from backend/data/*.json when running locally without a DB.

To seed production/local Postgres, set DATABASE_URL in backend/.env then:
  npm run seed:sample-europe
`);
}

async function main() {
  const dbUrl = getDatabaseUrl();
  if (!dbUrl || isPlaceholderEnv(process.env.DATABASE_URL)) {
    printHelp();
    process.exit(1);
  }

  await initDb();
  const catalog = JSON.parse(readFileSync(join(dataDir, "catalog.json"), "utf8"));
  const templates = JSON.parse(readFileSync(join(dataDir, "itinerary-templates.json"), "utf8"));
  const library = JSON.parse(readFileSync(join(dataDir, "itinerary-library.json"), "utf8"));

  if (!templates.europe?.days) {
    console.error("Missing europe template in itinerary-templates.json");
    process.exit(1);
  }

  const existingCatalog = (await getSiteConfig("catalog")) || catalog;
  const places = Array.isArray(existingCatalog.places) ? [...existingCatalog.places] : [...catalog.places];
  const europeFromFile = catalog.places.find((p) => p.slug === "europe");
  const idx = places.findIndex((p) => p.slug === "europe");
  if (europeFromFile) {
    if (idx >= 0) places[idx] = europeFromFile;
    else places.push(europeFromFile);
  }

  const mergedCatalog = {
    travelStyles: existingCatalog.travelStyles || catalog.travelStyles,
    durations: existingCatalog.durations || catalog.durations,
    places,
  };

  const existingTemplates = (await getSiteConfig("itinerary_templates")) || {};
  const mergedTemplates = { ...existingTemplates, europe: templates.europe };

  const existingLibrary = (await getSiteConfig("itinerary_library")) || { items: [] };
  const byId = new Map((existingLibrary.items || []).map((item) => [item.id, item]));
  for (const item of library.items || []) {
    byId.set(item.id, item);
  }
  const mergedLibrary = { items: [...byId.values()] };

  const okCatalog = await setSiteConfig("catalog", mergedCatalog);
  const okTemplates = await setSiteConfig("itinerary_templates", mergedTemplates);
  const okLibrary = await setSiteConfig("itinerary_library", mergedLibrary);

  if (!okCatalog || !okTemplates || !okLibrary) {
    console.error("DB write failed (check DATABASE_URL and network).");
    process.exit(1);
  }

  console.log("Seeded sample Europe package into Postgres.");
  console.log("  catalog → europe place updated");
  console.log("  itinerary_templates → europe (5 days, segments, route, inclusions)");
  console.log("  itinerary_library → europe library items merged");
  console.log("");
  console.log("View: /destinations/europe — book flow uses duration “5 days”.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

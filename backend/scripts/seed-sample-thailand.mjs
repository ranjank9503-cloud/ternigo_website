#!/usr/bin/env node
/**
 * Push sample Thailand package from backend/data/*.json into Postgres site_config.
 *
 * Requires DATABASE_URL (Neon production or local Postgres).
 *
 *   cd backend
 *   npx vercel env pull .env.local --environment production --scope ternigo
 *   npm run seed:sample-thailand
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

Do one of the following:

  A) Production Neon (recommended for live site data)
     Vercel "Sensitive" secrets are NOT included in \`vercel env pull\`
     (you may see DATABASE_URL="[SENSITIVE]" — that is not a real URL).

     Copy the pooled connection string from Neon:
       console.neon.tech → project Ternigo → Connect → pooled → copy

     Paste into backend/.env (or replace the line in .env.local):
       DATABASE_URL=postgresql://....neon.tech/neondb?sslmode=require

     Then:
       npm run seed:sample-thailand

  B) Local Postgres (docker compose in repo root)
     npm run db:up          # from repo root
     echo 'DATABASE_URL=postgresql://ternigo:ternigo@localhost:5432/ternigo' >> backend/.env
     npm run seed:sample-thailand

Without DATABASE_URL, the API still loads sample Thailand from backend/data/*.json when running locally without a DB.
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

  if (!templates.thailand?.days) {
    console.error("Missing thailand template in itinerary-templates.json");
    process.exit(1);
  }

  const existingCatalog = (await getSiteConfig("catalog")) || catalog;
  const places = Array.isArray(existingCatalog.places) ? [...existingCatalog.places] : [...catalog.places];
  const thailandFromFile = catalog.places.find((p) => p.slug === "thailand");
  const idx = places.findIndex((p) => p.slug === "thailand");
  if (thailandFromFile) {
    if (idx >= 0) places[idx] = thailandFromFile;
    else places.push(thailandFromFile);
  }

  const mergedCatalog = {
    travelStyles: existingCatalog.travelStyles || catalog.travelStyles,
    durations: existingCatalog.durations || catalog.durations,
    places,
  };

  const existingTemplates = (await getSiteConfig("itinerary_templates")) || {};
  const mergedTemplates = { ...existingTemplates, thailand: templates.thailand };

  const okCatalog = await setSiteConfig("catalog", mergedCatalog);
  const okTemplates = await setSiteConfig("itinerary_templates", mergedTemplates);

  if (!okCatalog || !okTemplates) {
    console.error("DB write failed (check DATABASE_URL and network).");
    process.exit(1);
  }

  console.log("Seeded sample Thailand package into Postgres.");
  console.log("  catalog → thailand place updated");
  console.log("  itinerary_templates → thailand (10 days, segments, route, inclusions)");
  console.log("");
  console.log("View: /book/thailand — duration “8 - 12 Days” → Continue to itinerary.");
  console.log("Redeploy ternigo-api on Vercel if production was already running (cache clears on cold start).");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

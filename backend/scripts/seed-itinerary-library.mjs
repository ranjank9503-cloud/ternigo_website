#!/usr/bin/env node
/**
 * Write itinerary library to Postgres site_config (and local JSON).
 *
 *   cd backend
 *   npm run seed:library
 */
import dotenv from "dotenv";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { initDb, getDatabaseUrl } from "../src/db.js";
import { hydrateLibraryCache, saveItineraryLibrary } from "../src/itineraryLibrary.js";

const backendRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: join(backendRoot, ".env") });

const dataDir = join(backendRoot, "data");

async function main() {
  const dbUrl = getDatabaseUrl();
  if (!dbUrl) {
    console.error("DATABASE_URL not set. For file-only local API, restart backend after generate-itinerary-library.mjs");
    process.exit(1);
  }

  await initDb();
  await hydrateLibraryCache();

  const libraryFile = JSON.parse(readFileSync(join(dataDir, "itinerary-library.json"), "utf8"));
  const result = await saveItineraryLibrary(libraryFile);
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  console.log(`Saved ${result.library.items.length} items to database.`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});

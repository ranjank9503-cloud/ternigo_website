#!/usr/bin/env node
/**
 * Write enriched fields back into destination-library-seed.json (images, rooms, etc.).
 *   node scripts/enrich-destination-library-seed.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { enrichDestinationSeed } from "./destination-library-enrichment.mjs";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const seedPath = join(dataDir, "destination-library-seed.json");

const raw = JSON.parse(readFileSync(seedPath, "utf8"));
const enriched = enrichDestinationSeed(raw);
writeFileSync(seedPath, `${JSON.stringify(enriched, null, 2)}\n`);
console.log(`Enriched ${seedPath}`);

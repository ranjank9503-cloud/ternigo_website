#!/usr/bin/env node
/**
 * Phase 0 — backfill travellers + journeys from all deals (Postgres only).
 * Usage: DATABASE_URL=... node backend/scripts/migrate-crm-phase0-travellers.mjs
 */
import { initDb, getPool } from "../src/db.js";
import { syncTravellersFromDeals } from "../src/crm/crmSyncFromDeals.js";

await initDb();
const pool = getPool();
if (!pool) {
  console.error("DATABASE_URL is required.");
  process.exit(1);
}

const result = await syncTravellersFromDeals({ limit: 100_000 });
console.log(JSON.stringify({ ok: true, ...result }, null, 2));
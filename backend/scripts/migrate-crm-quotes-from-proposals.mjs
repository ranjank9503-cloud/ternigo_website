#!/usr/bin/env node
/**
 * Backfill crm_quotes / crm_quote_versions / crm_quote_options from deal_proposals.
 *
 *   cd backend
 *   DATABASE_URL=postgresql://... node scripts/migrate-crm-quotes-from-proposals.mjs
 */
import dotenv from "dotenv";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const backendRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: join(backendRoot, ".env") });

const { initDb, getPool } = await import("../src/db.js");
const { backfillCrmQuotesForDeal } = await import("../src/crm/crmQuotes.js");

await initDb();
const pool = getPool();
if (!pool) {
  console.error("DATABASE_URL required.");
  process.exit(1);
}

const deals = await pool.query(
  `SELECT DISTINCT deal_id FROM deal_proposals ORDER BY deal_id`,
);
let ok = 0;
let skip = 0;
for (const row of deals.rows) {
  const dealId = row.deal_id;
  const result = await backfillCrmQuotesForDeal(dealId);
  if (result) {
    ok += 1;
    console.log(`synced deal ${dealId} → quote ${result.quote?.id}`);
  } else {
    skip += 1;
  }
}
console.log(`Done. ${ok} deals synced, ${skip} skipped.`);
process.exit(0);
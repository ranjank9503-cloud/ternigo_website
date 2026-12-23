import { listDeals } from "../deals.js";
import { upsertTravellerFromDeal } from "./travellers.js";

const SYNC_COOLDOWN_MS = 60_000;
let lastSyncFinishedAt = 0;
let inFlightSync = null;

/** Phase 0 bridge: mirror active deals into `travellers` for CRM v1 APIs. */
export async function syncTravellersFromDeals({ limit = 2000, force = false } = {}) {
  const now = Date.now();
  if (!force && inFlightSync) {
    return inFlightSync;
  }
  if (!force && now - lastSyncFinishedAt < SYNC_COOLDOWN_MS) {
    return { synced: 0, totalDeals: 0, skipped: true };
  }

  inFlightSync = (async () => {
    try {
      const deals = await listDeals({});
      const slice = deals.slice(0, limit);
      let synced = 0;
      for (const deal of slice) {
        const t = await upsertTravellerFromDeal(deal);
        if (t) synced += 1;
      }
      lastSyncFinishedAt = Date.now();
      return { synced, totalDeals: deals.length };
    } finally {
      inFlightSync = null;
    }
  })();

  return inFlightSync;
}
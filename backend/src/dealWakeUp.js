import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { transitionDeal } from "./deals.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const dealsFile = join(dataDir, "deals.json");

const DEFAULT_FOLLOW_UP_MINUTES = 15;

function defaultWakeFollowUp(now = new Date()) {
  return new Date(now.getTime() + DEFAULT_FOLLOW_UP_MINUTES * 60 * 1000).toISOString();
}

/**
 * Resume ON_HOLD deals whose wake_up_date has passed → DISCOVERY_PENDING with follow-up.
 */
export async function runOnHoldWakeUpTick(now = new Date()) {
  const pool = getPool();
  const actions = { woken: 0, errors: 0, ids: [] };

  let dealIds = [];

  if (!pool) {
    if (!existsSync(dealsFile)) {
      return { ok: true, skipped: true, reason: "no_deals_file", ...actions };
    }
    const all = JSON.parse(readFileSync(dealsFile, "utf8"));
    dealIds = all
      .filter(
        (d) =>
          d.status === "ON_HOLD" &&
          d.wakeUpDate &&
          new Date(d.wakeUpDate).getTime() <= now.getTime(),
      )
      .map((d) => d.id);
  } else {
    const result = await pool.query(
      `SELECT id FROM deals
       WHERE status = 'ON_HOLD'
         AND wake_up_date IS NOT NULL
         AND wake_up_date <= $1`,
      [now],
    );
    dealIds = result.rows.map((r) => r.id);
  }

  for (const id of dealIds) {
    const result = await transitionDeal(id, {
      toStatus: "DISCOVERY_PENDING",
      nextFollowUpAt: defaultWakeFollowUp(now),
      message: "Snooze ended — follow up with the traveller.",
    });
    if (result?.error) {
      actions.errors += 1;
      console.error("on-hold wake-up transition failed", id, result.error);
    } else {
      actions.woken += 1;
      actions.ids.push(id);
    }
  }

  return { ok: true, processed: dealIds.length, ...actions };
}

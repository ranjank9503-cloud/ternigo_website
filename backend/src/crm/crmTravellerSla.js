import { getPool } from "../db.js";
import { logCrmActivity } from "./crmActivities.js";
import { listTravellers, travellerIsOpen } from "./travellers.js";
import { syncTravellersFromDeals } from "./crmSyncFromDeals.js";

const MS_MINUTE = 60 * 1000;

export const TRAVELLER_SLA_THRESHOLDS = {
  warnMinutes: Number(process.env.CRM_TRAVELLER_SLA_WARN_MINUTES) || 30,
  breachMinutes: Number(process.env.CRM_TRAVELLER_SLA_BREACH_MINUTES) || 45,
};

async function notifySlack(text) {
  const url = String(process.env.CRM_SLACK_WEBHOOK_URL ?? "").trim();
  if (!url) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
  } catch (err) {
    console.error("Traveller SLA Slack notify failed", err);
  }
}

function firstTouchClockStart(traveller) {
  const created = traveller.createdAt ? new Date(traveller.createdAt) : null;
  return created && !Number.isNaN(created.getTime()) ? created : new Date();
}

async function scanFirstContactSlaCandidates() {
  await syncTravellersFromDeals();
  return (await listTravellers({ limit: 5000 })).filter(
    (t) =>
      travellerIsOpen(t) &&
      !t.firstContactAt &&
      (t.status === "Untouched" || t.stage === "PRE_QUALIFIED"),
  );
}

/** A5 — SLA warning markers only. */
export async function runTravellerSlaWarnings(now = new Date()) {
  const pool = getPool();
  if (!pool) {
    return { ok: true, skipped: true, reason: "no_database", warnings: 0 };
  }

  const warnMs = TRAVELLER_SLA_THRESHOLDS.warnMinutes * MS_MINUTE;
  const breachMs = TRAVELLER_SLA_THRESHOLDS.breachMinutes * MS_MINUTE;
  const travellers = await scanFirstContactSlaCandidates();

  let warnings = 0;
  for (const t of travellers) {
    const start = firstTouchClockStart(t);
    const elapsed = now.getTime() - start.getTime();
    if (elapsed >= breachMs) continue;
    if (elapsed >= warnMs && !t.slaWarningAt) {
      await pool.query(
        `UPDATE travellers SET sla_warning_at = $2, updated_at = NOW() WHERE id = $1`,
        [t.id, now.toISOString()],
      );
      warnings += 1;
    }
  }

  return {
    ok: true,
    scanned: travellers.length,
    warnings,
    thresholds: TRAVELLER_SLA_THRESHOLDS,
    ranAt: now.toISOString(),
  };
}

/** A6 — SLA breach markers + activity + Slack. */
export async function runTravellerSlaBreaches(now = new Date()) {
  const pool = getPool();
  if (!pool) {
    return { ok: true, skipped: true, reason: "no_database", breaches: 0 };
  }

  const breachMs = TRAVELLER_SLA_THRESHOLDS.breachMinutes * MS_MINUTE;
  const travellers = await scanFirstContactSlaCandidates();

  let breaches = 0;
  for (const t of travellers) {
    const start = firstTouchClockStart(t);
    const elapsed = now.getTime() - start.getTime();
    if (elapsed < breachMs || t.slaFirstTouchBreachedAt) continue;

    await pool.query(
      `UPDATE travellers SET
        sla_first_touch_breached_at = $2,
        sla_breach_count = sla_breach_count + 1,
        updated_at = NOW()
       WHERE id = $1`,
      [t.id, now.toISOString()],
    );
    breaches += 1;
    await logCrmActivity({
      travellerId: t.id,
      channel: "system",
      outcome: "sla_breach",
      note: `First-contact SLA breached (${TRAVELLER_SLA_THRESHOLDS.breachMinutes}m).`,
      authorId: "system",
      automated: true,
    });
    await notifySlack(
      `*CRM SLA* — ${t.name || "Lead"} (${t.ownerId || "unassigned"}) — no first contact in ${TRAVELLER_SLA_THRESHOLDS.breachMinutes}m.`,
    );
  }

  return {
    ok: true,
    scanned: travellers.length,
    breaches,
    thresholds: TRAVELLER_SLA_THRESHOLDS,
    ranAt: now.toISOString(),
  };
}

/**
 * First-contact SLA on travellers (30m warn / 45m breach by default).
 */
export async function runTravellerSlaTick(now = new Date()) {
  const pool = getPool();
  if (!pool) {
    return { ok: true, skipped: true, reason: "no_database", warnings: 0, breaches: 0 };
  }

  const warn = await runTravellerSlaWarnings(now);
  const breach = await runTravellerSlaBreaches(now);
  return {
    ok: true,
    scanned: warn.scanned,
    warnings: warn.warnings,
    breaches: breach.breaches,
    thresholds: TRAVELLER_SLA_THRESHOLDS,
    ranAt: now.toISOString(),
  };
}
import { randomUUID } from "node:crypto";
import { getDefaultTeamLeadId } from "./crmAgents.js";
import { DEAL_STATUSES, isTerminalStatus } from "./dealStateMachine.js";
import { getPool } from "./db.js";
import { transitionDeal } from "./deals.js";
import {
  leadTierFirstTouchBreachMinutes,
  leadTierFirstTouchWarnMinutes,
} from "./leadScore.js";

const MS_MINUTE = 60 * 1000;
const MS_HOUR = 60 * MS_MINUTE;
const MS_DAY = 24 * MS_HOUR;

export const SLA_THRESHOLDS = {
  firstTouchWarningMinutes: Number(process.env.CRM_SLA_FIRST_TOUCH_WARN_MINUTES) || 15,
  firstTouchBreachMinutes: Number(process.env.CRM_SLA_FIRST_TOUCH_BREACH_MINUTES) || 30,
  followUpOverdueHours: Number(process.env.CRM_SLA_FOLLOWUP_OVERDUE_HOURS) || 2,
  ghostedDays: Number(process.env.CRM_SLA_GHOSTED_DAYS) || 5,
};

const ACTIVE_STATUSES = DEAL_STATUSES.filter((s) => !isTerminalStatus(s) && s !== "ON_HOLD");

async function insertDealEvent(pool, event) {
  if (!pool) return;
  await pool.query(
    `INSERT INTO deal_events (
       id, deal_id, event_type, from_status, to_status, message, metadata, created_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)`,
    [
      event.id,
      event.dealId,
      event.eventType,
      event.fromStatus,
      event.toStatus,
      event.message,
      JSON.stringify(event.metadata ?? {}),
      event.createdAt,
    ],
  );
}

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
    console.error("CRM Slack notify failed", err);
  }
}

function dealLabel(row) {
  const num = String(row.deal_number ?? "").padStart(4, "0");
  const name = row.contact_name || "Lead";
  const dest = row.destination_label ? ` · ${row.destination_label}` : "";
  return `DEAL-${num} ${name}${dest}`;
}

/**
 * Idempotent SLA scan — safe to run on a cron schedule.
 */
export async function runSlaTick(now = new Date()) {
  const pool = getPool();
  if (!pool) {
    return {
      ok: true,
      skipped: true,
      reason: "no_database",
      processed: 0,
      actions: {},
    };
  }

  const teamLeadId = getDefaultTeamLeadId();
  const warnMs = SLA_THRESHOLDS.firstTouchWarningMinutes * MS_MINUTE;
  const breachMs = SLA_THRESHOLDS.firstTouchBreachMinutes * MS_MINUTE;
  const overdueMs = SLA_THRESHOLDS.followUpOverdueHours * MS_HOUR;
  const ghostMs = SLA_THRESHOLDS.ghostedDays * MS_DAY;

  const actions = {
    warnings: 0,
    firstTouchBreaches: 0,
    followUpAtRisk: 0,
    ghostedClosed: 0,
  };

  const firstTouch = await pool.query(
    `SELECT * FROM deals
     WHERE status = 'NEW_INGESTED'
       AND first_contact_made_at IS NULL`,
  );

  for (const row of firstTouch.rows) {
    const ingestedAt = new Date(row.ingested_at);
    const elapsed = now.getTime() - ingestedAt.getTime();
    const tier = row.lead_tier ?? "";
    const warnMinutes = leadTierFirstTouchWarnMinutes(tier) ?? SLA_THRESHOLDS.firstTouchWarningMinutes;
    const breachMinutes =
      leadTierFirstTouchBreachMinutes(tier) ?? SLA_THRESHOLDS.firstTouchBreachMinutes;
    const rowWarnMs = warnMinutes * MS_MINUTE;
    const rowBreachMs = breachMinutes * MS_MINUTE;

    if (elapsed >= rowWarnMs && !row.sla_warning_at) {
      await pool.query(`UPDATE deals SET sla_warning_at = $2, updated_at = $2 WHERE id = $1`, [
        row.id,
        now,
      ]);
      await insertDealEvent(pool, {
        id: randomUUID(),
        dealId: row.id,
        eventType: "sla_warning",
        fromStatus: row.status,
        toStatus: row.status,
        message: `First-touch SLA warning (${warnMinutes}m).`,
        metadata: { ingestedAt: ingestedAt.toISOString(), leadTier: tier },
        createdAt: now.toISOString(),
      });
      actions.warnings += 1;
      await notifySlack(
        `🟡 CRM SLA warning: ${dealLabel(row)} still NEW_INGESTED (${warnMinutes}m, tier ${tier || "default"}). Assigned: ${row.assigned_to || "unassigned"}`,
      );
    }

    if (elapsed >= rowBreachMs && !row.sla_first_touch_breached_at) {
      const previousAssignee = row.assigned_to || "";
      await pool.query(
        `UPDATE deals SET
           assigned_to = $2,
           team_lead_id = $2,
           sla_first_touch_breached_at = $3,
           sla_breach_count = sla_breach_count + 1,
           updated_at = $3
         WHERE id = $1`,
        [row.id, teamLeadId, now],
      );
      await insertDealEvent(pool, {
        id: randomUUID(),
        dealId: row.id,
        eventType: "sla_first_touch_breach",
        fromStatus: row.status,
        toStatus: row.status,
        message: `First-touch SLA breach (${SLA_THRESHOLDS.firstTouchBreachMinutes}m) — reassigned to team lead.`,
        metadata: { previousAssignee, teamLeadId },
        createdAt: now.toISOString(),
      });
      actions.firstTouchBreaches += 1;
      await notifySlack(
        `🔴 CRM SLA breach: ${dealLabel(row)} reassigned to ${teamLeadId} (was: ${previousAssignee || "unassigned"}).`,
      );
    }
  }

  const followUpOverdue = await pool.query(
    `SELECT * FROM deals
     WHERE status = ANY($1::text[])
       AND next_follow_up_at IS NOT NULL
       AND next_follow_up_at + ($2::int * INTERVAL '1 hour') <= $3`,
    [ACTIVE_STATUSES, SLA_THRESHOLDS.followUpOverdueHours, now],
  );

  for (const row of followUpOverdue.rows) {
    const followUpAt = new Date(row.next_follow_up_at);
    const atRiskAt = row.at_risk_at ? new Date(row.at_risk_at) : null;
    if (atRiskAt && atRiskAt >= followUpAt) continue;

    await pool.query(
      `UPDATE deals SET
         at_risk_at = $2,
         sla_breach_count = sla_breach_count + 1,
         updated_at = $2
       WHERE id = $1`,
      [row.id, now],
    );
    await insertDealEvent(pool, {
      id: randomUUID(),
      dealId: row.id,
      eventType: "sla_follow_up_overdue",
      fromStatus: row.status,
      toStatus: row.status,
      message: `Follow-up overdue by ${SLA_THRESHOLDS.followUpOverdueHours}h — flagged at risk.`,
      metadata: { nextFollowUpAt: followUpAt.toISOString() },
      createdAt: now.toISOString(),
    });
    actions.followUpAtRisk += 1;
    await notifySlack(
      `🔴 CRM at-risk: ${dealLabel(row)} follow-up was due ${followUpAt.toISOString()} (assigned: ${row.assigned_to || "unassigned"}).`,
    );
  }

  const ghostCandidates = await pool.query(
    `SELECT * FROM deals
     WHERE status = ANY($1::text[])
       AND first_contact_made_at IS NOT NULL
       AND COALESCE(last_customer_activity_at, first_contact_made_at) + ($2::int * INTERVAL '1 day') <= $3`,
    [ACTIVE_STATUSES, SLA_THRESHOLDS.ghostedDays, now],
  );

  for (const row of ghostCandidates.rows) {
    const result = await transitionDeal(row.id, {
      toStatus: "CLOSED_LOST",
      lossReason: "UNRESPONSIVE_GHOSTED",
      message: `Auto-closed after ${SLA_THRESHOLDS.ghostedDays} days with no customer reply (SLA worker).`,
    });
    if (!result.error) {
      actions.ghostedClosed += 1;
      await notifySlack(`🟣 CRM ghosted: ${dealLabel(row)} auto-closed as UNRESPONSIVE_GHOSTED.`);
    }
  }

  const processed =
    actions.warnings +
    actions.firstTouchBreaches +
    actions.followUpAtRisk +
    actions.ghostedClosed;

  return {
    ok: true,
    skipped: false,
    at: now.toISOString(),
    thresholds: SLA_THRESHOLDS,
    processed,
    actions,
  };
}

export async function listAtRiskDeals() {
  const pool = getPool();
  if (!pool) return [];

  const result = await pool.query(
    `SELECT * FROM deals
     WHERE at_risk_at IS NOT NULL
       AND status = ANY($1::text[])
     ORDER BY at_risk_at DESC`,
    [ACTIVE_STATUSES],
  );

  const { mapDealRow } = await import("./deals.js");
  return result.rows.map((row) => mapDealRow(row));
}

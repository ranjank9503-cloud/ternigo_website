import { getPool } from "../db.js";
import { logCrmActivity } from "./crmActivities.js";
import { createCrmTask } from "./crmTasks.js";
import { listTravellers, travellerIsOpen } from "./travellers.js";
import { isOpenPipeline } from "./crmPipelineMap.js";
import { getLeadScoreWeights } from "./crmLeadScoreConfig.js";
import { qualificationProgressForTraveller } from "./crmLeadQualification.js";
import { syncTravellersFromDeals } from "./crmSyncFromDeals.js";

const MS_HOUR = 60 * 60 * 1000;
const MS_DAY = 24 * MS_HOUR;

const DEFAULT_D7_REMINDERS = [
  { offsetDays: -37, taskTitle: "D7: Balance reminder T-37" },
  { offsetDays: -32, taskTitle: "D7: Balance reminder T-32" },
  { offsetDays: -21, taskTitle: "D7: Escalate balance T-21", priority: "high" },
];
const STALE_HOURS = Number(process.env.CRM_A8_STALE_HOURS) || 48;

async function hasOpenTaskWithPrefix(travellerId, prefix) {
  const pool = getPool();
  if (!pool) return false;
  const result = await pool.query(
    `SELECT id FROM crm_tasks
     WHERE traveller_id = $1 AND status IN ('open','in_progress')
       AND title LIKE $2 LIMIT 1`,
    [travellerId, `${prefix}%`],
  );
  return result.rows.length > 0;
}

export async function runA8StaleLeadNudge(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, reason: "no_database", nudged: 0 };

  const travellers = (await listTravellers({ limit: 5000 })).filter(
    (t) => travellerIsOpen(t) && t.stage === "QUALIFIED",
  );

  let nudged = 0;
  const cutoff = now.getTime() - STALE_HOURS * MS_HOUR;

  for (const t of travellers) {
    const lastActivity = await pool.query(
      `SELECT created_at FROM crm_activities WHERE traveller_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [t.id],
    );
    const lastAt = lastActivity.rows[0]?.created_at
      ? new Date(lastActivity.rows[0].created_at).getTime()
      : t.createdAt
        ? new Date(t.createdAt).getTime()
        : 0;
    if (lastAt > cutoff) continue;
    if (await hasOpenTaskWithPrefix(t.id, "A8:")) continue;

    await createCrmTask(
      {
        taskType: "Follow-up",
        title: "A8: Stale qualified lead",
        description: `No activity in ${STALE_HOURS}h — re-engage traveller.`,
        ownerId: t.ownerId || "",
        travellerId: t.id,
        priority: "normal",
        channel: "system",
      },
      "system",
    );
    nudged += 1;
  }

  return { ok: true, nudged, staleHours: STALE_HOURS, ranAt: now.toISOString() };
}

export async function runB4FollowUpOverdue(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, reason: "no_database", escalated: 0 };

  const travellers = (await listTravellers({ limit: 5000 })).filter((t) => {
    if (!isOpenPipeline(t.stage, t.status)) return false;
    if (!t.nextFollowUpAt) return false;
    return new Date(t.nextFollowUpAt).getTime() < now.getTime();
  });

  let escalated = 0;
  for (const t of travellers) {
    if (await hasOpenTaskWithPrefix(t.id, "B4:")) continue;
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: "B4: Overdue follow-up",
        description: `Follow-up was due ${t.nextFollowUpAt}.`,
        ownerId: t.ownerId || "",
        travellerId: t.id,
        priority: "high",
        dueAt: now.toISOString(),
        channel: "system",
      },
      "system",
    );
    await logCrmActivity({
      travellerId: t.id,
      channel: "system",
      outcome: "follow_up_overdue",
      note: "B4: follow-up overdue escalation task created.",
      authorId: "system",
      automated: true,
    });
    escalated += 1;
  }

  return { ok: true, escalated, ranAt: now.toISOString() };
}

export async function runB2HandoffPending(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, reason: "no_database", reminded: 0 };

  const travellers = (await listTravellers({ limit: 5000 })).filter(
    (t) => t.handoffStatus === "pending_accept" && t.handoffToId && !t.handoffAcceptedAt,
  );

  let reminded = 0;
  const minAgeMs = 30 * 60 * 1000;

  for (const t of travellers) {
    const sentAt = t.handoffSentAt ? new Date(t.handoffSentAt).getTime() : 0;
    if (!sentAt || now.getTime() - sentAt < minAgeMs) continue;
    if (await hasOpenTaskWithPrefix(t.id, "B2:")) continue;

    await createCrmTask(
      {
        taskType: "Follow-up",
        title: "B2: Accept qualified handoff",
        description: t.handoffNote || "Handoff waiting for acceptance.",
        ownerId: t.handoffToId,
        travellerId: t.id,
        priority: "high",
        channel: "system",
      },
      "system",
    );
    reminded += 1;
  }

  return { ok: true, reminded, ranAt: now.toISOString() };
}

export async function runB1QualificationReminder(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, reason: "no_database", reminded: 0 };

  const weights = await getLeadScoreWeights();
  const travellers = (await listTravellers({ limit: 5000 })).filter(
    (t) => isOpenPipeline(t.stage, t.status) && !t.handoffSentAt,
  );

  let reminded = 0;
  for (const t of travellers) {
    const progress = qualificationProgressForTraveller(t, {
      qualifyThreshold: weights.qualifyThreshold ?? 50,
    });
    if (progress.readyToHandoff || progress.complete >= progress.total) continue;
    if (await hasOpenTaskWithPrefix(t.id, "B1:")) continue;

    await createCrmTask(
      {
        taskType: "Review",
        title: "B1: Complete qualification checklist",
        description: `Missing: ${progress.missing.join(", ")} (${progress.complete}/${progress.total}).`,
        ownerId: t.ownerId || "",
        travellerId: t.id,
        priority: "normal",
        channel: "system",
      },
      "system",
    );
    reminded += 1;
  }

  return { ok: true, reminded, ranAt: now.toISOString() };
}

/** B5 — bridge legacy ON_HOLD wake-up cron into CRM engine. */
export async function runB5OnHoldWakeUp(now = new Date()) {
  const { runOnHoldWakeUpTick } = await import("../dealWakeUp.js");
  const wake = await runOnHoldWakeUpTick(now);
  await syncTravellersFromDeals();
  return { ok: true, ...wake, ranAt: now.toISOString() };
}

/** A7 — remind owner before on-hold wake date. */
export async function runA7OnHoldNurture(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, reason: "no_database", reminded: 0 };

  const horizon = new Date(now.getTime() + MS_DAY);
  const result = await pool.query(
    `SELECT d.id, d.assigned_to, d.contact_name, d.wake_up_date, t.id AS traveller_id
     FROM deals d
     LEFT JOIN travellers t ON t.legacy_deal_id = d.id
     WHERE d.status = 'ON_HOLD'
       AND d.wake_up_date IS NOT NULL
       AND d.wake_up_date > $1
       AND d.wake_up_date <= $2`,
    [now, horizon],
  );

  let reminded = 0;
  for (const row of result.rows) {
    const travellerId = row.traveller_id;
    if (!travellerId) continue;
    if (await hasOpenTaskWithPrefix(travellerId, "A7:")) continue;
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: "A7: On-hold wake-up soon",
        description: `${row.contact_name || "Lead"} leaves on-hold ${new Date(row.wake_up_date).toLocaleDateString("en-IN")}.`,
        ownerId: row.assigned_to || "",
        travellerId,
        priority: "normal",
        channel: "system",
      },
      "system",
    );
    reminded += 1;
  }

  return { ok: true, reminded, ranAt: now.toISOString() };
}

/** D7 — configurable T-n balance reminders (AU2 MVP). */
export async function runD7BalanceReminders(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, reason: "no_database", tasks: 0 };

  const cfgRow = await pool.query(`SELECT config FROM crm_automations WHERE code = 'D7' LIMIT 1`);
  const config = cfgRow.rows[0]?.config ?? {};
  const reminders = Array.isArray(config.reminders) ? config.reminders : DEFAULT_D7_REMINDERS;

  const journeys = await pool.query(
    `SELECT j.id, j.departure_date, j.owner_id, j.traveller_id, j.journey_number
     FROM journeys j
     WHERE j.departure_date IS NOT NULL
       AND j.journey_status NOT IN ('CLOSED', 'CANCELLED')`,
  );

  let tasks = 0;
  for (const j of journeys.rows) {
    if (!j.traveller_id || !j.departure_date) continue;
    const dep = new Date(j.departure_date);
    dep.setHours(12, 0, 0, 0);

    for (const step of reminders) {
      const offsetDays = Number(step.offsetDays);
      if (!Number.isFinite(offsetDays)) continue;
      const trigger = new Date(dep.getTime() + offsetDays * MS_DAY);
      if (Math.abs(trigger.getTime() - now.getTime()) > MS_DAY) continue;

      const prefix = `D7:T${offsetDays}:`;
      if (await hasOpenTaskWithPrefix(j.traveller_id, prefix)) continue;

      await createCrmTask(
        {
          taskType: "Follow-up",
          title: `${prefix} ${step.taskTitle || "Balance reminder"}`,
          description: `Journey ${j.journey_number} · departure ${j.departure_date}`,
          ownerId: j.owner_id || "",
          travellerId: j.traveller_id,
          journeyId: j.id,
          priority: step.priority === "high" ? "high" : "normal",
          channel: "system",
        },
        "system",
      );
      tasks += 1;
    }
  }

  return { ok: true, tasks, steps: reminders.length, ranAt: now.toISOString() };
}
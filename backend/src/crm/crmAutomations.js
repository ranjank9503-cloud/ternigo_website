import { getPool } from "../db.js";
import { countConsecutiveNoAnswerOutcomes, logCrmActivity } from "./crmActivities.js";
import { applyTravellerDisposition } from "./crmDispositions.js";
import { isOpenPipeline } from "./crmPipelineMap.js";
import { syncTravellersFromDeals } from "./crmSyncFromDeals.js";
import { createCrmTask } from "./crmTasks.js";
import { listTravellers } from "./travellers.js";

const B3_NO_ANSWER_THRESHOLD = Number(process.env.CRM_B3_NO_ANSWER_COUNT) || 5;
const B7_TASK_PREFIX = "B7:";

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
    console.error("CRM automation Slack notify failed", err);
  }
}

export function isB7RunWindow(now = new Date(), tz = process.env.CRM_B7_TIMEZONE || "Asia/Kolkata") {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const minutes = hour * 60 + minute;
  const target = 21 * 60;
  const tolerance = Number(process.env.CRM_B7_WINDOW_MINUTES) || 20;
  return Math.abs(minutes - target) <= tolerance;
}

async function hasOpenB7TaskToday(travellerId) {
  const pool = getPool();
  if (!pool) return false;
  const result = await pool.query(
    `SELECT id FROM crm_tasks
     WHERE traveller_id = $1
       AND status IN ('open', 'in_progress')
       AND title LIKE $2
       AND created_at >= date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata')
     LIMIT 1`,
    [travellerId, `${B7_TASK_PREFIX}%`],
  );
  return result.rows.length > 0;
}

/**
 * B7 — End-of-shift scan for open leads with no next follow-up (PRD § automation).
 */
export async function runNoNextStepB7(now = new Date()) {
  const pool = getPool();
  if (!pool) {
    return { ok: true, skipped: true, reason: "no_database", flagged: 0, tasksCreated: 0 };
  }

  await syncTravellersFromDeals();

  const travellers = await listTravellers({ limit: 5000 });
  const openNoStep = travellers.filter(
    (t) => isOpenPipeline(t.stage, t.status) && !t.nextFollowUpAt,
  );

  let tasksCreated = 0;
  let activitiesLogged = 0;
  const byOwner = new Map();

  const dueAt = new Date(now.getTime() + 30 * 60 * 1000).toISOString();

  for (const t of openNoStep) {
    const owner = t.ownerId || "unassigned";
    byOwner.set(owner, (byOwner.get(owner) ?? 0) + 1);

    if (await hasOpenB7TaskToday(t.id)) continue;

    const created = await createCrmTask(
      {
        taskType: "Follow-up",
        title: `${B7_TASK_PREFIX} Set next follow-up`,
        description: "Automation B7 — open lead has no scheduled next step before end of shift.",
        dueAt,
        ownerId: owner === "unassigned" ? "" : owner,
        travellerId: t.id,
        channel: "system",
        priority: "high",
      },
      "system",
    );
    if (created.task) tasksCreated += 1;

    await logCrmActivity({
      travellerId: t.id,
      channel: "system",
      outcome: "no_next_step",
      note: "B7: flagged — no next follow-up scheduled at EOD check.",
      authorId: "system",
      automated: true,
      statusBefore: { stage: t.stage, status: t.status },
      statusAfter: { stage: t.stage, status: t.status },
    });
    activitiesLogged += 1;
  }

  if (openNoStep.length > 0) {
    const ownerLines = [...byOwner.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([o, n]) => `· ${o}: ${n}`)
      .join("\n");
    await notifySlack(
      `*CRM B7* — ${openNoStep.length} open lead(s) with no next step at EOD.\n${ownerLines}`,
    );
  }

  return {
    ok: true,
    flagged: openNoStep.length,
    tasksCreated,
    activitiesLogged,
    ranAt: now.toISOString(),
  };
}

/**
 * B3 — Five consecutive no-answer dispositions → Lost (PRD automation).
 */
export async function runFiveNoAnswerB3(now = new Date()) {
  const pool = getPool();
  if (!pool) {
    return { ok: true, skipped: true, reason: "no_database", closed: 0 };
  }

  await syncTravellersFromDeals();

  const travellers = await listTravellers({ limit: 5000 });
  let closed = 0;
  const systemActor = { username: "system" };

  for (const t of travellers) {
    if (!isOpenPipeline(t.stage, t.status)) continue;
    const streak = await countConsecutiveNoAnswerOutcomes(t.id);
    if (streak < B3_NO_ANSWER_THRESHOLD) continue;

    const result = await applyTravellerDisposition(
      t.id,
      {
        channel: "system",
        outcome: "no_answer",
        stage: t.stage,
        status: "Lost",
        reason: `B3: ${B3_NO_ANSWER_THRESHOLD} consecutive no-answer attempts`,
        note: "Automatically closed by B3.",
        version: t.version,
      },
      systemActor,
    );
    if (!result.error) {
      closed += 1;
      await notifySlack(
        `*CRM B3* — ${t.name || "Lead"} (${t.destinationLabel || "no dest"}) auto-marked Lost after ${streak} no-answers.`,
      );
    }
  }

  return { ok: true, closed, ranAt: now.toISOString() };
}

export async function runCrmAutomationsTick(now = new Date(), { forceB7 = false } = {}) {
  const { runScheduledAutomationTick } = await import("./crmAutomationEngine.js");
  return runScheduledAutomationTick(now, { forceB7 });
}
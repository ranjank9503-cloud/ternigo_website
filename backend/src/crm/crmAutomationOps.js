import { getPool } from "../db.js";
import { setSiteConfig, getSiteConfig } from "../siteConfig.js";
import { createCrmTask } from "./crmTasks.js";
import { listTravellers } from "./travellers.js";
import { syncJourneyLifecycleForDeal } from "./crmJourneyState.js";
import { getGamificationRules, getXpLeaderboard } from "./crmGamification.js";
import { getCrmSlaConfig } from "./crmSlaConfig.js";
import { getCrmAutoAssignConfig } from "../crmAutoAssignConfig.js";
import {
  countEffectiveLoadsForAgents,
  resolveAgentMaxLeads,
} from "../crmAgentCapacity.js";
import { getCrmIntegrationsStatus } from "./crmIntegrationsStatus.js";

/** I1 — Internal funnel snapshot for reports tiles (<5m stale on read). */
export async function runI1ReportsSnapshot(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true, reason: "no_db" };

  const stages = await pool.query(
    `SELECT stage, COUNT(*)::int AS n FROM travellers GROUP BY stage`,
  );
  const payload = {
    capturedAt: now.toISOString(),
    byStage: stages.rows.map((r) => ({ stage: r.stage, count: r.n })),
  };
  await setSiteConfig("crm_i1_funnel_snapshot", payload);
  return { ok: true, stages: stages.rows.length };
}

/** I2 — SLA breach digest task for team leads when breaches spike. */
export async function runI2SlaDigest(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const breaches = await pool.query(
    `SELECT COUNT(*)::int AS n FROM travellers
     WHERE sla_first_touch_breached_at >= NOW() - interval '24 hours'`,
  );
  const count = breaches.rows[0]?.n ?? 0;
  if (count < 3) return { ok: true, breaches: count, tasks: 0 };

  const leads = await pool.query(
    `SELECT username FROM admin_users WHERE crm_role = 'team_lead' AND is_active = true`,
  );
  let tasks = 0;
  for (const row of leads.rows) {
    await createCrmTask(
      {
        ownerId: row.username,
        title: `I2: ${count} first-touch SLA breaches (24h)`,
        taskType: "To-do",
        dueAt: new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString(),
        description: "Review assignment and after-hours coverage.",
        priority: "high",
      },
      "automation",
    );
    tasks += 1;
  }
  return { ok: true, breaches: count, tasks };
}

/** G1 — Post-return feedback task (departure passed, journey still active). */
export async function runG1PostTripFeedback(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const result = await pool.query(
    `SELECT j.id, j.journey_number, j.legacy_deal_id, j.owner_id, tr.departure_date
     FROM journeys j
     JOIN travellers tr ON tr.id = j.traveller_id
     WHERE COALESCE(j.departure_date, tr.departure_date) IS NOT NULL
       AND COALESCE(j.departure_date, tr.departure_date) < $1::date
       AND j.journey_status NOT IN ('Complete', 'Cancelled')
     LIMIT 30`,
    [now],
  );
  let created = 0;
  for (const row of result.rows) {
    const title = `G1: Post-trip feedback · ${row.journey_number}`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE title = $1 AND status IN ('open','in_progress') LIMIT 1`,
      [title],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        ownerId: row.owner_id,
        journeyId: row.id,
        title,
        taskType: "Follow-up",
        dueAt: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
        description: "Collect traveller feedback and close journey lifecycle.",
      },
      "automation",
    );
    created += 1;
  }
  return { ok: true, created };
}

/** G2 — Auto-complete journeys after return date + buffer. */
export async function runG2AutoCompleteJourneys(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };
  const result = await pool.query(
    `UPDATE journeys SET journey_status = 'Complete', updated_at = NOW()
     WHERE return_date IS NOT NULL AND return_date < $1::date
       AND journey_status NOT IN ('Complete', 'Cancelled')
     RETURNING id`,
    [now],
  );
  return { ok: true, completed: result.rowCount ?? 0 };
}

/** G3 — Referral nudge when feedback NPS is promoter. */
export async function runG3ReferralNudge(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };
  const rows = await pool.query(
    `SELECT f.journey_id, j.journey_number, j.owner_id
     FROM crm_journey_feedback f
     JOIN journeys j ON j.id = f.journey_id
     WHERE f.nps >= 9 AND f.captured_at >= NOW() - interval '7 days'
     LIMIT 20`,
  );
  let tasks = 0;
  for (const row of rows.rows) {
    const title = `G3: Referral ask · ${row.journey_number}`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE title = $1 AND status IN ('open','in_progress') LIMIT 1`,
      [title],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        ownerId: row.owner_id,
        journeyId: row.journey_id,
        title,
        taskType: "Follow-up",
        dueAt: new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString(),
        description: "Promoter NPS — ask for referral or review.",
      },
      "automation",
    );
    tasks += 1;
  }
  return { ok: true, tasks };
}

/** H1 — Open amendment follow-up when traveller is negotiating. */
export async function runH1ChangeAmendmentFollowUp(now = new Date()) {
  const travellers = await listTravellers({});
  let created = 0;
  const pool = getPool();
  if (!pool) return { ok: true, created: 0 };

  for (const t of travellers.filter((x) => x.status === "Negotiating").slice(0, 25)) {
    const title = `H1: Amendment follow-up · ${t.name}`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE traveller_id = $1 AND title LIKE 'H1:%' AND status IN ('open','in_progress') LIMIT 1`,
      [t.id],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        travellerId: t.id,
        ownerId: t.ownerId,
        title,
        taskType: "Follow-up",
        dueAt: new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString(),
        description: "Confirm change request scope and updated quote timeline.",
      },
      "automation",
    );
    created += 1;
  }
  return { ok: true, created };
}

/** H2 — Cancellation tier reminder for booked journeys with open change requests. */
export async function runH2CancellationTierReminder(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };
  const rows = await pool.query(
    `SELECT c.id, c.journey_id, c.title, j.owner_id, j.journey_number
     FROM crm_journey_change_requests c
     JOIN journeys j ON j.id = c.journey_id
     WHERE c.kind = 'cancellation' AND c.status IN ('open','in_review')
     LIMIT 15`,
  );
  let tasks = 0;
  for (const row of rows.rows) {
    const title = `H2: Cancellation policy · ${row.journey_number}`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE title = $1 AND status IN ('open','in_progress') LIMIT 1`,
      [title],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        ownerId: row.owner_id,
        journeyId: row.journey_id,
        title,
        taskType: "To-do",
        dueAt: new Date(now.getTime() + 6 * 60 * 60 * 1000).toISOString(),
        description: row.title,
      },
      "automation",
    );
    tasks += 1;
  }
  return { ok: true, tasks };
}

/** I3 — Persist XP leaderboard snapshot for dashboards. */
export async function runI3LeaderboardSnapshot() {
  const rows = await getXpLeaderboard({ limit: 20 });
  await setSiteConfig("crm_i3_leaderboard_snapshot", {
    capturedAt: new Date().toISOString(),
    rows,
  });
  return { ok: true, count: rows.length };
}

/** I4 — Sync journey lifecycle for recent won deals. */
export async function runI4JourneyLifecycleSync() {
  const pool = getPool();
  if (!pool) return { skipped: true };
  const deals = await pool.query(
    `SELECT id FROM deals WHERE status = 'CLOSED_WON' AND updated_at >= NOW() - interval '14 days' LIMIT 25`,
  );
  let synced = 0;
  for (const row of deals.rows) {
    await syncJourneyLifecycleForDeal(row.id, "I4");
    synced += 1;
  }
  return { ok: true, synced };
}

/** H4 — Escalate on-trip issues past SLA (FM4). */
export async function runH4TripIssueSla(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const overdue = await pool.query(
    `SELECT i.id, i.issue_number, i.title, i.severity, i.owner_id, i.journey_id, j.journey_number
     FROM crm_journey_trip_issues i
     JOIN journeys j ON j.id = i.journey_id
     WHERE i.status IN ('open', 'in_progress')
       AND i.escalated_at IS NULL
       AND i.sla_due_at IS NOT NULL
       AND i.sla_due_at < $1
     LIMIT 20`,
    [now],
  );
  let escalated = 0;
  for (const row of overdue.rows) {
    await pool.query(`UPDATE crm_journey_trip_issues SET escalated_at = $2 WHERE id = $1`, [
      row.id,
      now,
    ]);
    const owners = new Set([row.owner_id].filter(Boolean));
    const leads = await pool.query(
      `SELECT username FROM admin_users WHERE crm_role = 'team_lead' AND is_active = true LIMIT 3`,
    );
    for (const tl of leads.rows) owners.add(tl.username);
    for (const ownerId of owners) {
      const title = `H4: Issue SLA · ${row.issue_number}`;
      const dup = await pool.query(
        `SELECT id FROM crm_tasks WHERE title = $1 AND status IN ('open','in_progress') LIMIT 1`,
        [title],
      );
      if (dup.rows.length) continue;
      await createCrmTask(
        {
          ownerId,
          journeyId: row.journey_id,
          title,
          taskType: "To-do",
          priority: row.severity === "safety" ? "high" : "normal",
          dueAt: new Date(now.getTime() + 60 * 60 * 1000).toISOString(),
          description: row.title,
        },
        "automation",
      );
    }
    escalated += 1;
  }
  return { ok: true, escalated };
}

/** I5 — Incentive waiting_travel → earned after return date. */
export async function runI5IncentiveTravelComplete(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };
  const result = await pool.query(
    `UPDATE crm_incentive_accruals a
     SET status = 'earned', updated_at = NOW()
     FROM journeys j
     WHERE a.journey_id = j.id AND a.status = 'waiting_travel'
       AND j.return_date IS NOT NULL AND j.return_date < $1::date
     RETURNING a.id`,
    [now],
  );
  return { ok: true, earned: result.rowCount ?? 0 };
}

const MS_HOUR = 60 * 60 * 1000;

async function slaTargetMinutes(id, fallback) {
  const cfg = await getCrmSlaConfig();
  const row = (cfg.targets ?? []).find((t) => t.id === id);
  return Number(row?.targetMinutes ?? fallback);
}

/** H3 — Date-change journey requests past reply SLA → owner / TL tasks. */
export async function runH3DateChangeSla(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const targetMin = await slaTargetMinutes("change_request_reply", 12 * 60);
  const warnMin = Math.max(60, Math.floor(targetMin * 0.66));
  const warnCut = new Date(now.getTime() - warnMin * 60 * 1000);
  const breachCut = new Date(now.getTime() - targetMin * 60 * 1000);

  const rows = await pool.query(
    `SELECT c.id, c.title, c.created_at, j.id AS journey_id, j.journey_number, j.owner_id
     FROM crm_journey_change_requests c
     JOIN journeys j ON j.id = c.journey_id
     WHERE c.kind IN ('date_change', 'amendment')
       AND c.status IN ('open', 'in_review')
       AND c.created_at < $1
     LIMIT 25`,
    [warnCut],
  );

  let warned = 0;
  let breached = 0;
  for (const row of rows.rows) {
    const breachedSla = new Date(row.created_at) < breachCut;
    const prefix = breachedSla ? "H3: SLA breach" : "H3: SLA warn";
    const title = `${prefix} · ${row.journey_number}`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE journey_id = $1 AND title LIKE 'H3:%' AND status IN ('open','in_progress') LIMIT 1`,
      [row.journey_id],
    );
    if (dup.rows.length) continue;

    await createCrmTask(
      {
        ownerId: row.owner_id,
        journeyId: row.journey_id,
        title,
        taskType: "Follow-up",
        priority: breachedSla ? "high" : "normal",
        dueAt: now.toISOString(),
        description: row.title,
      },
      "automation",
    );
    if (breachedSla) breached += 1;
    else warned += 1;
  }
  return { ok: true, warned, breached, targetMinutes: targetMin };
}

/** H5 — Open cancellation requests aging > 48h → finance follow-up task. */
export async function runH5RefundFollowUp(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const cutoff = new Date(now.getTime() - 48 * MS_HOUR);
  const rows = await pool.query(
    `SELECT c.id, c.title, j.id AS journey_id, j.journey_number, j.owner_id
     FROM crm_journey_change_requests c
     JOIN journeys j ON j.id = c.journey_id
     WHERE c.kind = 'cancellation'
       AND c.status IN ('open', 'in_review')
       AND c.created_at < $1
     LIMIT 20`,
    [cutoff],
  );

  let tasks = 0;
  for (const row of rows.rows) {
    const title = `H5: Refund queue · ${row.journey_number}`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE title = $1 AND status IN ('open','in_progress') LIMIT 1`,
      [title],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        ownerId: row.owner_id,
        journeyId: row.journey_id,
        title,
        taskType: "To-do",
        priority: "high",
        dueAt: new Date(now.getTime() + 4 * MS_HOUR).toISOString(),
        description: `Cancellation open 48h+ — ${row.title}`,
      },
      "automation",
    );
    tasks += 1;
  }
  return { ok: true, tasks };
}

/** H6 — Partner clawback placeholder: disputed partner lines → ops task. */
export async function runH6PartnerClawbackWatch(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const rows = await pool.query(
    `SELECT pl.id, pl.partner_name, j.id AS journey_id, j.journey_number, j.owner_id
     FROM journey_partner_lines pl
     JOIN journeys j ON j.id = pl.journey_id
     WHERE pl.status = 'disputed'
     LIMIT 15`,
  );
  let tasks = 0;
  for (const row of rows.rows) {
    const title = `H6: Partner dispute · ${row.journey_number}`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE journey_id = $1 AND title = $2 AND status IN ('open','in_progress') LIMIT 1`,
      [row.journey_id, title],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        ownerId: row.owner_id,
        journeyId: row.journey_id,
        title,
        taskType: "Ops",
        dueAt: now.toISOString(),
        description: row.partner_name,
      },
      "automation",
    );
    tasks += 1;
  }
  return { ok: true, tasks };
}

/** H7 — Insurance rider reminder when notes mention insurance but journey not booked. */
export async function runH7InsuranceRiderReminder(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const rows = await pool.query(
    `SELECT j.id, j.journey_number, j.owner_id
     FROM journeys j
     JOIN travellers tr ON tr.id = j.traveller_id
     WHERE j.journey_status IN ('Booked', 'ReadyToTravel')
       AND j.departure_date IS NOT NULL
       AND j.departure_date <= (CURRENT_DATE + interval '14 days')
       AND tr.trip_summary ILIKE '%insurance%'
     LIMIT 12`,
  );
  let tasks = 0;
  for (const row of rows.rows) {
    const title = `H7: Insurance check · ${row.journey_number}`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE journey_id = $1 AND title LIKE 'H7:%' AND status IN ('open','in_progress') LIMIT 1`,
      [row.id],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        ownerId: row.owner_id,
        journeyId: row.id,
        title,
        taskType: "To-do",
        dueAt: now.toISOString(),
        description: "Journey notes mention insurance — confirm rider or waiver on file.",
      },
      "automation",
    );
    tasks += 1;
  }
  return { ok: true, tasks };
}

/** H8 — Force majeure tagged issues → team lead broadcast task. */
export async function runH8ForceMajeureAlert(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const rows = await pool.query(
    `SELECT issue_number, title, journey_id
     FROM crm_journey_trip_issues
     WHERE status IN ('open', 'in_progress')
       AND (category ILIKE '%weather%' OR category = 'force_majeure' OR title ILIKE '%force majeure%')
       AND created_at >= NOW() - interval '7 days'
     LIMIT 10`,
  );
  if (!rows.rows.length) return { ok: true, tasks: 0 };

  const leads = await pool.query(
    `SELECT username FROM admin_users WHERE crm_role = 'team_lead' AND is_active = true`,
  );
  let tasks = 0;
  for (const tl of leads.rows) {
    const title = `H8: Force majeure watch (${rows.rows.length})`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE owner_id = $1 AND title = $2 AND status IN ('open','in_progress') LIMIT 1`,
      [tl.username, title],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        ownerId: tl.username,
        title,
        taskType: "To-do",
        priority: "high",
        dueAt: now.toISOString(),
        description: rows.rows.map((r) => `${r.issue_number}: ${r.title}`).join(" · "),
      },
      "automation",
    );
    tasks += 1;
  }
  return { ok: true, tasks };
}

/** G4 — Weekly gamification ledger sanity snapshot. */
export async function runG4GamificationAudit(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const anomalies = await pool.query(
    `SELECT COUNT(*)::int AS n FROM crm_xp_ledger WHERE points < 0 AND reversed_at IS NULL`,
  );
  const count = anomalies.rows[0]?.n ?? 0;
  await setSiteConfig("crm_g4_audit_snapshot", {
    capturedAt: now.toISOString(),
    negativeEntries: count,
  });
  if (count < 1) return { ok: true, tasks: 0, negativeEntries: 0 };

  const admins = await pool.query(
    `SELECT username FROM admin_users WHERE crm_role = 'admin' AND is_active = true LIMIT 3`,
  );
  let tasks = 0;
  for (const row of admins.rows) {
    const title = `G4: XP ledger review (${count} negative)`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE owner_id = $1 AND title = $2 AND status IN ('open','in_progress') LIMIT 1`,
      [row.username, title],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        ownerId: row.username,
        title,
        taskType: "To-do",
        dueAt: new Date(now.getTime() + 24 * MS_HOUR).toISOString(),
        description: "Review negative XP rows before payroll export.",
      },
      "automation",
    );
    tasks += 1;
  }
  return { ok: true, tasks, negativeEntries: count };
}

/** G5 — Monday kudos digest for team leads (top XP last 7 days). */
export async function runG5KudosDigest(now = new Date()) {
  const istDay = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
  }).format(now);
  if (istDay !== "Monday") {
    return { ok: true, skipped: true, reason: "not_monday" };
  }

  const pool = getPool();
  if (!pool) return { skipped: true };

  const top = await pool.query(
    `SELECT username, SUM(points)::int AS pts
     FROM crm_xp_ledger
     WHERE reversed_at IS NULL AND created_at >= NOW() - interval '7 days'
     GROUP BY username
     ORDER BY pts DESC
     LIMIT 3`,
  );
  const blurb = top.rows.map((r) => `${r.username} (+${r.pts} XP)`).join(", ") || "No XP logged.";

  const leads = await pool.query(
    `SELECT username FROM admin_users WHERE crm_role = 'team_lead' AND is_active = true`,
  );
  let tasks = 0;
  for (const row of leads.rows) {
    const title = "G5: Weekly kudos digest";
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE owner_id = $1 AND title = $2 AND created_at >= date_trunc('week', NOW()) LIMIT 1`,
      [row.username, title],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        ownerId: row.username,
        title,
        taskType: "To-do",
        dueAt: now.toISOString(),
        description: `Top performers: ${blurb}`,
      },
      "automation",
    );
    tasks += 1;
  }
  return { ok: true, tasks, top: top.rows.length };
}

/** G6 — Pending incentive accruals → admin review task. */
export async function runG6IncentiveAccrualReview(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const pending = await pool.query(
    `SELECT COUNT(*)::int AS n, COALESCE(SUM(amount_inr), 0)::int AS inr
     FROM crm_incentive_accruals WHERE status = 'pending'`,
  );
  const count = pending.rows[0]?.n ?? 0;
  if (count < 1) return { ok: true, tasks: 0, pending: 0 };

  const admins = await pool.query(
    `SELECT username FROM admin_users WHERE crm_role IN ('admin', 'team_lead') AND is_active = true LIMIT 4`,
  );
  let tasks = 0;
  for (const row of admins.rows) {
    const title = `G6: Pending incentives (${count})`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE owner_id = $1 AND title LIKE 'G6:%' AND status IN ('open','in_progress') LIMIT 1`,
      [row.username],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        ownerId: row.username,
        title,
        taskType: "To-do",
        dueAt: new Date(now.getTime() + 8 * MS_HOUR).toISOString(),
        description: `${count} accrual(s) · ₹${pending.rows[0]?.inr ?? 0} pending approval.`,
      },
      "automation",
    );
    tasks += 1;
  }
  return { ok: true, tasks, pending: count };
}

/** G7 — waiting_travel accruals with departure within 7 days → owner reminder. */
export async function runG7PreTravelIncentiveReminder(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const rows = await pool.query(
    `SELECT a.id, a.username, a.amount_inr, j.journey_number, j.departure_date
     FROM crm_incentive_accruals a
     JOIN journeys j ON j.id = a.journey_id
     WHERE a.status = 'waiting_travel'
       AND j.departure_date IS NOT NULL
       AND j.departure_date <= (CURRENT_DATE + interval '7 days')
     LIMIT 20`,
  );
  let tasks = 0;
  for (const row of rows.rows) {
    const title = `G7: Incentive pre-travel · ${row.journey_number}`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE title = $1 AND status IN ('open','in_progress') LIMIT 1`,
      [title],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        ownerId: row.username,
        title,
        taskType: "To-do",
        dueAt: now.toISOString(),
        description: `₹${row.amount_inr} moves to earned after return · departure ${String(row.departure_date).slice(0, 10)}.`,
      },
      "automation",
    );
    tasks += 1;
  }
  return { ok: true, tasks };
}

/** G8 — Season mission kickoff on first Monday of month when missions enabled. */
export async function runG8SeasonMissionKickoff(now = new Date()) {
  const rules = await getGamificationRules();
  if (!rules.mechanics?.missions) {
    return { ok: true, skipped: true, reason: "missions_disabled" };
  }

  const istDayNum = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
    }).format(now),
  );
  if (istDayNum > 7) return { ok: true, skipped: true, reason: "not_first_week" };

  const pool = getPool();
  if (!pool) return { skipped: true };

  const experts = await pool.query(
    `SELECT username FROM admin_users WHERE crm_role = 'travel_expert' AND is_active = true`,
  );
  let tasks = 0;
  const month = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    month: "long",
  }).format(now);
  for (const row of experts.rows) {
    const title = `G8: ${month} mission`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE owner_id = $1 AND title = $2 LIMIT 1`,
      [row.username, title],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        ownerId: row.username,
        title,
        taskType: "To-do",
        dueAt: new Date(now.getTime() + 7 * 24 * MS_HOUR).toISOString(),
        description: "Complete monthly mission targets in G1 performance view.",
      },
      "automation",
    );
    tasks += 1;
  }
  return { ok: true, tasks };
}

/** I6 — Capacity forecast snapshot for admin dashboards. */
export async function runI6CapacityForecast(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const config = await getCrmAutoAssignConfig();
  const agents = await pool.query(
    `SELECT id, display_name, max_active_leads
     FROM crm_agents
     WHERE is_active = true AND auto_assign_enabled = true`,
  );
  const ids = agents.rows.map((r) => r.id);
  const loads = await countEffectiveLoadsForAgents(ids, config);
  const rows = agents.rows.map((a) => {
    const max = resolveAgentMaxLeads(a, config);
    const load = Math.round((loads[a.id] ?? 0) * 10) / 10;
    return {
      agentId: a.id,
      displayName: a.display_name || a.id,
      load,
      max,
      atCapacity: max != null && load >= max,
    };
  });
  await setSiteConfig("crm_i6_capacity_forecast", {
    capturedAt: now.toISOString(),
    rows,
    fullCount: rows.filter((r) => r.atCapacity).length,
  });
  return { ok: true, agents: rows.length, atCapacity: rows.filter((r) => r.atCapacity).length };
}

/** I7 — Data quality: open travellers missing normalized phone. */
export async function runI7DataQualitySweep(now = new Date()) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const bad = await pool.query(
    `SELECT COUNT(*)::int AS n FROM travellers
     WHERE stage IN ('PRE_QUALIFIED', 'QUALIFIED')
       AND status NOT IN ('Lost', 'Won')
       AND (phone_e164 IS NULL OR phone_e164 = '')`,
  );
  const count = bad.rows[0]?.n ?? 0;
  await setSiteConfig("crm_i7_data_quality", {
    capturedAt: now.toISOString(),
    missingPhone: count,
  });
  if (count < 5) return { ok: true, missingPhone: count, tasks: 0 };

  const leads = await pool.query(
    `SELECT username FROM admin_users WHERE crm_role = 'team_lead' AND is_active = true LIMIT 3`,
  );
  let tasks = 0;
  for (const row of leads.rows) {
    const title = `I7: Lead data quality (${count} missing phone)`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE owner_id = $1 AND title = $2 AND status IN ('open','in_progress') LIMIT 1`,
      [row.username, title],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        ownerId: row.username,
        title,
        taskType: "To-do",
        dueAt: new Date(now.getTime() + 24 * MS_HOUR).toISOString(),
        description: "Open pipeline rows lack E.164 phone — dedupe and outreach at risk.",
      },
      "automation",
    );
    tasks += 1;
  }
  return { ok: true, missingPhone: count, tasks };
}

/** I8 — Integration / cron health check for admins. */
export async function runI8WebhookHealth(now = new Date()) {
  const status = await getCrmIntegrationsStatus();
  const issues = [];
  if (!status.channels.whatsapp.configured) issues.push("WhatsApp proxy not configured");
  if (!status.cron.secretConfigured && process.env.NODE_ENV === "production") {
    issues.push("CRM cron secret missing");
  }
  await setSiteConfig("crm_i8_integration_health", {
    capturedAt: now.toISOString(),
    issues,
    channels: status.channels,
  });
  if (!issues.length) return { ok: true, issues: 0, tasks: 0 };

  const pool = getPool();
  if (!pool) return { ok: true, issues: issues.length, tasks: 0 };

  const admins = await pool.query(
    `SELECT username FROM admin_users WHERE crm_role = 'admin' AND is_active = true LIMIT 2`,
  );
  let tasks = 0;
  for (const row of admins.rows) {
    const title = `I8: Integration health (${issues.length})`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE owner_id = $1 AND title LIKE 'I8:%' AND created_at >= NOW() - interval '7 days' LIMIT 1`,
      [row.username],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        ownerId: row.username,
        title,
        taskType: "To-do",
        priority: "high",
        dueAt: now.toISOString(),
        description: issues.join(" · "),
      },
      "automation",
    );
    tasks += 1;
  }
  return { ok: true, issues: issues.length, tasks };
}

const SERIES_STUBS = {};

export function makeSeriesStub(code) {
  const meta = SERIES_STUBS[code] ?? { note: "Catalogue placeholder" };
  return async () => ({ ok: true, code, ...meta });
}

export async function runI3WarmReportsCache() {
  return runI3LeaderboardSnapshot();
}
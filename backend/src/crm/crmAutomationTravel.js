import { getPool } from "../db.js";
import { istCalendarDate, latestCheckInsForJourneysOnDate } from "./crmJourneyDailyCheckIns.js";
import { createCrmTask } from "./crmTasks.js";
import { getTravellerByLegacyDealId } from "./travellers.js";

const MS_DAY = 24 * 60 * 60 * 1000;

/**
 * F1 — 7 days before departure, nudge traveller + owner if journey not ReadyToTravel.
 */
export async function runF1PreDepartureBriefing(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, nudged: 0 };

  const target = new Date(now.getTime() + 7 * MS_DAY);
  const targetStr = target.toISOString().slice(0, 10);

  const rows = await pool.query(
    `SELECT j.id, j.legacy_deal_id, j.owner_id, j.destination_label, j.journey_status
     FROM journeys j
     WHERE j.departure_date = $1::date
       AND j.journey_status NOT IN ('Complete', 'Cancelled', 'Travelling')`,
    [targetStr],
  );

  let nudged = 0;
  for (const row of rows.rows) {
    const dealId = row.legacy_deal_id;
    const traveller = dealId ? await getTravellerByLegacyDealId(dealId) : null;
    const travellerId = traveller?.id ?? null;
    if (!travellerId) continue;

    const ownerId = String(row.owner_id ?? traveller.ownerId ?? "").trim();
    const label = row.destination_label || "Trip";
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: `F1: T-7 briefing — ${label}`,
        description: "Confirm documents, payments, and travel kit before departure week.",
        ownerId,
        travellerId,
        journeyId: row.id,
        priority: "normal",
        channel: "whatsapp",
        dueAt: now.toISOString(),
      },
      "system",
    );
    nudged += 1;
  }

  return { ok: true, nudged };
}

/** F2 — Departure day checklist for journeys entering travel. */
export async function runF2DepartureDayChecklist(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, tasks: 0 };

  const today = now.toISOString().slice(0, 10);
  const rows = await pool.query(
    `SELECT j.id, j.legacy_deal_id, j.owner_id, j.destination_label
     FROM journeys j
     WHERE j.departure_date = $1::date
       AND j.journey_status NOT IN ('Cancelled', 'Complete')`,
    [today],
  );

  let tasks = 0;
  for (const row of rows.rows) {
    const dealId = row.legacy_deal_id;
    const traveller = dealId ? await getTravellerByLegacyDealId(dealId) : null;
    const travellerId = traveller?.id ?? null;
    if (!travellerId) continue;

    const dup = await pool.query(
      `SELECT id FROM crm_tasks
       WHERE traveller_id = $1 AND title LIKE 'F2:%' AND created_at::date = CURRENT_DATE
       LIMIT 1`,
      [travellerId],
    );
    if (dup.rows.length) continue;

    const ownerId = String(row.owner_id ?? traveller.ownerId ?? "").trim();
    const label = row.destination_label || "Trip";
    await createCrmTask(
      {
        taskType: "Ops",
        title: `F2: Departure day — ${label}`,
        description: "Confirm transfers, hotel vouchers, and emergency contacts with traveller.",
        ownerId,
        travellerId,
        journeyId: row.id,
        priority: "high",
        channel: "whatsapp",
        dueAt: now.toISOString(),
      },
      "system",
    );
    tasks += 1;
  }

  return { ok: true, tasks };
}

/** F3 — Travellers on trip without today's portal check-in get an owner chase task (after 10:00 IST). */
export async function runF3DailyCheckInChase(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, tasks: 0 };

  const istHour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hour12: false,
    }).format(now),
  );
  if (istHour < 10) {
    return { ok: true, skipped: true, reason: "before_window", tasks: 0 };
  }

  const today = istCalendarDate(now);

  const ops = await pool.query(
    `SELECT t.id AS op_id, t.deal_id, t.status, j.id AS journey_id, j.owner_id, j.destination_label
     FROM trip_operations t
     JOIN journeys j ON j.legacy_deal_id = t.deal_id
     WHERE t.status = 'C5_ON_TRIP'`,
  );

  const journeyIds = ops.rows.map((r) => r.journey_id).filter(Boolean);
  const checkIns = await latestCheckInsForJourneysOnDate(journeyIds, today);

  let tasks = 0;
  for (const row of ops.rows) {
    if (!row.journey_id || checkIns.has(row.journey_id)) continue;

    const dealId = row.deal_id;
    const traveller = dealId ? await getTravellerByLegacyDealId(dealId) : null;
    const travellerId = traveller?.id ?? null;
    if (!travellerId) continue;

    const dup = await pool.query(
      `SELECT id FROM crm_tasks
       WHERE traveller_id = $1 AND title LIKE 'F3:%' AND created_at::date = CURRENT_DATE
       LIMIT 1`,
      [travellerId],
    );
    if (dup.rows.length) continue;

    const ownerId = String(row.owner_id ?? traveller.ownerId ?? "").trim();
    const label = row.destination_label || "Trip";
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: `F3: Daily check-in — ${label}`,
        description: "No portal check-in yet today · WhatsApp traveller and log disposition.",
        ownerId,
        travellerId,
        journeyId: row.journey_id,
        priority: "normal",
        channel: "whatsapp",
        dueAt: now.toISOString(),
      },
      "system",
    );
    tasks += 1;
  }

  return { ok: true, tasks, checkInDate: today };
}

function calendarDateOffset(now, days) {
  const d = new Date(now.getTime() + days * MS_DAY);
  return d.toISOString().slice(0, 10);
}

async function hasOpenJourneyTask(pool, journeyId, prefix) {
  const dup = await pool.query(
    `SELECT id FROM crm_tasks
     WHERE journey_id = $1 AND title LIKE $2 AND status IN ('open', 'in_progress')
     LIMIT 1`,
    [journeyId, `${prefix}%`],
  );
  return dup.rows.length > 0;
}

/** F4 — T-3 return prep task for on-trip / pre-return journeys. */
export async function runF4ReturnPrepBriefing(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, tasks: 0 };

  const target = calendarDateOffset(now, 3);
  const rows = await pool.query(
    `SELECT j.id, j.legacy_deal_id, j.owner_id, j.destination_label
     FROM journeys j
     WHERE j.return_date = $1::date
       AND j.journey_status NOT IN ('Complete', 'Cancelled')`,
    [target],
  );

  let tasks = 0;
  for (const row of rows.rows) {
    if (await hasOpenJourneyTask(pool, row.id, "F4:")) continue;
    const traveller = row.legacy_deal_id
      ? await getTravellerByLegacyDealId(row.legacy_deal_id)
      : null;
    const ownerId = String(row.owner_id ?? traveller?.ownerId ?? "").trim();
    const label = row.destination_label || "Trip";
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: `F4: T-3 return prep — ${label}`,
        description: "Confirm transfers, feedback ask, and post-trip documents before return.",
        ownerId,
        travellerId: traveller?.id ?? null,
        journeyId: row.id,
        priority: "normal",
        channel: "whatsapp",
        dueAt: now.toISOString(),
      },
      "system",
    );
    tasks += 1;
  }
  return { ok: true, tasks };
}

/** F5 — Return day welcome-home touchpoint. */
export async function runF5ReturnDayTouchpoint(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, tasks: 0 };

  const today = now.toISOString().slice(0, 10);
  const rows = await pool.query(
    `SELECT j.id, j.legacy_deal_id, j.owner_id, j.destination_label
     FROM journeys j
     WHERE j.return_date = $1::date
       AND j.journey_status NOT IN ('Cancelled')`,
    [today],
  );

  let tasks = 0;
  for (const row of rows.rows) {
    const dup = await pool.query(
      `SELECT id FROM crm_tasks
       WHERE journey_id = $1 AND title LIKE 'F5:%' AND created_at::date = CURRENT_DATE
       LIMIT 1`,
      [row.id],
    );
    if (dup.rows.length) continue;

    const traveller = row.legacy_deal_id
      ? await getTravellerByLegacyDealId(row.legacy_deal_id)
      : null;
    const ownerId = String(row.owner_id ?? traveller?.ownerId ?? "").trim();
    const label = row.destination_label || "Trip";
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: `F5: Welcome home — ${label}`,
        description: "WhatsApp safe-landing check; schedule L7 feedback if not captured.",
        ownerId,
        travellerId: traveller?.id ?? null,
        journeyId: row.id,
        priority: "high",
        channel: "whatsapp",
        dueAt: now.toISOString(),
      },
      "system",
    );
    tasks += 1;
  }
  return { ok: true, tasks };
}

/** F6 — Two consecutive on-trip days without portal check-in → owner escalation task. */
export async function runF6MissedCheckInStreak(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, tasks: 0 };

  const today = istCalendarDate(now);
  const yesterdayParts = new Date(now.getTime() - MS_DAY);
  const yesterday = istCalendarDate(yesterdayParts);

  const ops = await pool.query(
    `SELECT t.deal_id, j.id AS journey_id, j.owner_id, j.destination_label
     FROM trip_operations t
     JOIN journeys j ON j.legacy_deal_id = t.deal_id
     WHERE t.status = 'C5_ON_TRIP'`,
  );

  const journeyIds = ops.rows.map((r) => r.journey_id).filter(Boolean);
  const todayIns = await latestCheckInsForJourneysOnDate(journeyIds, today);
  const ydayIns = await latestCheckInsForJourneysOnDate(journeyIds, yesterday);

  let tasks = 0;
  for (const row of ops.rows) {
    const jid = row.journey_id;
    if (!jid || todayIns.has(jid) || ydayIns.has(jid)) continue;
    if (await hasOpenJourneyTask(pool, jid, "F6:")) continue;

    const traveller = row.deal_id ? await getTravellerByLegacyDealId(row.deal_id) : null;
    const ownerId = String(row.owner_id ?? traveller?.ownerId ?? "").trim();
    const label = row.destination_label || "Trip";
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: `F6: Check-in streak — ${label}`,
        description: "No portal check-in for 2 days on trip · call traveller and log FM4 issue if needed.",
        ownerId,
        travellerId: traveller?.id ?? null,
        journeyId: jid,
        priority: "high",
        channel: "whatsapp",
        dueAt: now.toISOString(),
      },
      "system",
    );
    tasks += 1;
  }
  return { ok: true, tasks };
}

/** F7 — Safety on-trip issues open > 4h without escalation. */
export async function runF7SafetyIssueChase(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, tasks: 0 };

  const cutoff = new Date(now.getTime() - 4 * 60 * 60 * 1000);
  const rows = await pool.query(
    `SELECT i.id, i.issue_number, i.title, i.journey_id, i.owner_id, j.journey_number, j.legacy_deal_id
     FROM crm_journey_trip_issues i
     JOIN journeys j ON j.id = i.journey_id
     WHERE i.severity = 'safety'
       AND i.status IN ('open', 'in_progress')
       AND i.escalated_at IS NULL
       AND i.created_at < $1
     LIMIT 15`,
    [cutoff],
  );

  let tasks = 0;
  for (const row of rows.rows) {
    const title = `F7: Safety issue — ${row.issue_number}`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE title = $1 AND status IN ('open', 'in_progress') LIMIT 1`,
      [title],
    );
    if (dup.rows.length) continue;

    await pool.query(`UPDATE crm_journey_trip_issues SET escalated_at = $2 WHERE id = $1`, [
      row.id,
      now,
    ]);

    const traveller = row.legacy_deal_id
      ? await getTravellerByLegacyDealId(row.legacy_deal_id)
      : null;
    await createCrmTask(
      {
        taskType: "Ops",
        title,
        description: row.title,
        ownerId: row.owner_id,
        travellerId: traveller?.id ?? null,
        journeyId: row.journey_id,
        priority: "high",
        dueAt: now.toISOString(),
      },
      "system",
    );
    tasks += 1;
  }
  return { ok: true, tasks };
}

/** F8 — Partner lines still not voucher-ready by T-5 departure. */
export async function runF8PartnerVoucherChase(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, tasks: 0 };

  const target = calendarDateOffset(now, 5);
  const rows = await pool.query(
    `SELECT j.id, j.journey_number, j.owner_id, j.legacy_deal_id, j.destination_label,
            COUNT(pl.id)::int AS pending
     FROM journeys j
     JOIN journey_partner_lines pl ON pl.journey_id = j.id
     WHERE j.departure_date = $1::date
       AND pl.voucher_ready_at IS NULL
       AND pl.status NOT IN ('cancelled', 'voucher_sent')
     GROUP BY j.id
     HAVING COUNT(pl.id) > 0`,
    [target],
  );

  let tasks = 0;
  for (const row of rows.rows) {
    if (await hasOpenJourneyTask(pool, row.id, "F8:")) continue;
    const traveller = row.legacy_deal_id
      ? await getTravellerByLegacyDealId(row.legacy_deal_id)
      : null;
    const ownerId = String(row.owner_id ?? traveller?.ownerId ?? "").trim();
    const label = row.destination_label || row.journey_number;
    await createCrmTask(
      {
        taskType: "Ops",
        title: `F8: Vouchers T-5 — ${label}`,
        description: `${row.pending} partner line(s) still need voucher confirmation before departure.`,
        ownerId,
        travellerId: traveller?.id ?? null,
        journeyId: row.id,
        priority: "high",
        dueAt: now.toISOString(),
      },
      "system",
    );
    tasks += 1;
  }
  return { ok: true, tasks };
}
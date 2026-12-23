import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";

function mapRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    journeyId: row.journey_id ?? row.journeyId,
    dealId: row.deal_id ?? row.dealId,
    userId: row.user_id ?? row.userId,
    checkInDate:
      row.check_in_date instanceof Date
        ? row.check_in_date.toISOString().slice(0, 10)
        : String(row.check_in_date ?? "").slice(0, 10),
    mood: row.mood ?? "ok",
    note: row.note ?? "",
    needsHelp: Boolean(row.needs_help ?? row.needsHelp),
    createdAt: row.created_at?.toISOString?.() ?? row.createdAt,
  };
}

export function istCalendarDate(d = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${y}-${m}-${day}`;
}

/** Latest check-in per journey for a given calendar date (IST). */
export async function latestCheckInsForJourneysOnDate(journeyIds, checkInDate) {
  const pool = getPool();
  const out = new Map();
  if (!pool || !journeyIds?.length) return out;

  const result = await pool.query(
    `SELECT DISTINCT ON (journey_id) *
     FROM journey_daily_check_ins
     WHERE journey_id = ANY($1::uuid[]) AND check_in_date = $2::date
     ORDER BY journey_id, created_at DESC`,
    [journeyIds, checkInDate],
  );
  for (const row of result.rows) {
    const mapped = mapRow(row);
    if (mapped?.journeyId) out.set(mapped.journeyId, mapped);
  }
  return out;
}

export async function getCheckInForJourneyOnDate(journeyId, checkInDate) {
  const pool = getPool();
  if (!pool || !journeyId) return null;
  const result = await pool.query(
    `SELECT * FROM journey_daily_check_ins
     WHERE journey_id = $1 AND check_in_date = $2::date
     ORDER BY created_at DESC LIMIT 1`,
    [journeyId, checkInDate],
  );
  return mapRow(result.rows[0]);
}

export function summarizeCheckInForBoard(checkIn, { openIssues = 0 } = {}) {
  if (openIssues > 0) {
    return { label: "Issue open", tone: "danger" };
  }
  if (!checkIn) {
    return { label: "No reply yet", tone: "muted" };
  }
  if (checkIn.needsHelp || checkIn.mood === "issue") {
    return { label: "Needs help", tone: "danger" };
  }
  const raw = String(checkIn.note ?? "").trim();
  const snippet = raw.length > 48 ? `${raw.slice(0, 45)}…` : raw;
  if (snippet) {
    return { label: `Daily check-in · “${snippet}”`, tone: "ok" };
  }
  return { label: "Checked in today", tone: "ok" };
}

const MOODS = new Set(["great", "ok", "issue"]);

export async function upsertJourneyDailyCheckIn({
  journeyId,
  dealId,
  userId,
  note = "",
  mood = "ok",
  needsHelp = false,
  checkInDate = istCalendarDate(),
}) {
  const pool = getPool();
  if (!pool) return { error: "Database unavailable.", status: 503 };

  const moodNorm = MOODS.has(String(mood)) ? String(mood) : "ok";
  const noteTrim = String(note ?? "").trim().slice(0, 500);
  const help = Boolean(needsHelp) || moodNorm === "issue";

  const id = randomUUID();
  const result = await pool.query(
    `INSERT INTO journey_daily_check_ins (
      id, journey_id, deal_id, user_id, check_in_date, mood, note, needs_help
    ) VALUES ($1,$2,$3,$4,$5::date,$6,$7,$8)
    ON CONFLICT (journey_id, check_in_date) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      mood = EXCLUDED.mood,
      note = EXCLUDED.note,
      needs_help = EXCLUDED.needs_help,
      created_at = NOW()
    RETURNING *`,
    [id, journeyId, dealId, userId, checkInDate, moodNorm, noteTrim, help],
  );
  return { checkIn: mapRow(result.rows[0]), status: 200 };
}
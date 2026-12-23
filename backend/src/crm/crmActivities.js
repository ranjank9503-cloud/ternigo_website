import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";

export async function logCrmActivity({
  travellerId,
  journeyId = null,
  channel,
  direction = "outbound",
  outcome = "",
  reason = "",
  note = "",
  authorId = "",
  automated = false,
  statusBefore = null,
  statusAfter = null,
}) {
  const pool = getPool();
  if (!pool) return null;
  const id = randomUUID();
  await pool.query(
    `INSERT INTO crm_activities (
      id, traveller_id, journey_id, channel, direction, outcome, reason, note,
      author_id, automated, status_before, status_after
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb)`,
    [
      id,
      travellerId,
      journeyId,
      channel,
      direction,
      outcome,
      reason,
      note,
      authorId,
      automated,
      statusBefore ? JSON.stringify(statusBefore) : null,
      statusAfter ? JSON.stringify(statusAfter) : null,
    ],
  );
  return id;
}

export async function latestActivityNoteForTraveller(travellerId) {
  const pool = getPool();
  if (!pool) return "";
  const result = await pool.query(
    `SELECT note FROM crm_activities WHERE traveller_id = $1 AND note <> ''
     ORDER BY created_at DESC LIMIT 1`,
    [travellerId],
  );
  return String(result.rows[0]?.note ?? "");
}

/** Most recent manual disposition by this author for a deal-linked traveller (after status change). */
export async function hasManualDispositionForDealTransition({
  legacyDealId,
  authorId,
  toPipelineStatus,
  since,
}) {
  const pool = getPool();
  if (!pool || !legacyDealId || !authorId) return false;
  const sinceAt = since ?? new Date(Date.now() - 30 * 60 * 1000);
  const result = await pool.query(
    `SELECT status_after FROM crm_activities a
     INNER JOIN travellers t ON t.id = a.traveller_id
     WHERE t.legacy_deal_id = $1
       AND a.author_id = $2
       AND a.automated = false
       AND a.created_at >= $3
     ORDER BY a.created_at DESC
     LIMIT 1`,
    [legacyDealId, authorId, sinceAt],
  );
  const row = result.rows[0];
  if (!row?.status_after) return false;
  const after = row.status_after;
  const targetStatus = toPipelineStatus?.status;
  if (targetStatus && after?.status === targetStatus) return true;
  return false;
}

export async function listActivitiesForTraveller(travellerId, { limit = 50 } = {}) {
  const pool = getPool();
  if (!pool || !travellerId) return [];
  const result = await pool.query(
    `SELECT id, channel, direction, outcome, reason, note, author_id, automated,
            status_before, status_after, created_at
     FROM crm_activities
     WHERE traveller_id = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [travellerId, Math.min(limit, 100)],
  );
  return result.rows.map((row) => ({
    id: row.id,
    channel: row.channel,
    direction: row.direction,
    outcome: row.outcome,
    reason: row.reason,
    note: row.note,
    authorId: row.author_id,
    automated: Boolean(row.automated),
    statusBefore: row.status_before,
    statusAfter: row.status_after,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
  }));
}

export async function countConsecutiveNoAnswerOutcomes(travellerId, limit = 10) {
  const pool = getPool();
  if (!pool || !travellerId) return 0;
  const result = await pool.query(
    `SELECT outcome FROM crm_activities
     WHERE traveller_id = $1 AND outcome <> ''
     ORDER BY created_at DESC
     LIMIT $2`,
    [travellerId, Math.min(limit, 20)],
  );
  let count = 0;
  for (const row of result.rows) {
    if (String(row.outcome) === "no_answer") count += 1;
    else break;
  }
  return count;
}
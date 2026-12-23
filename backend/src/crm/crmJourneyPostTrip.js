import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";
import { logCrmActivity } from "./crmActivities.js";
import { writeCrmAudit } from "./crmAudit.js";
import { getJourneyById } from "./journeys.js";
import { patchJourney, JOURNEY_STATUSES } from "./crmJourneyState.js";
import { awardXp } from "./crmGamification.js";

function mapFeedback(row) {
  if (!row) return null;
  return {
    journeyId: row.journey_id,
    nps: row.nps != null ? Number(row.nps) : null,
    summary: row.summary ?? "",
    ratings: row.ratings ?? {},
    nextTripInterest: row.next_trip_interest ?? "",
    source: row.source ?? "staff",
    capturedAt: row.captured_at?.toISOString?.() ?? row.captured_at ?? null,
    updatedAt: row.updated_at?.toISOString?.() ?? row.updated_at,
  };
}

function mapChange(row) {
  return {
    id: row.id,
    journeyId: row.journey_id,
    kind: row.kind,
    status: row.status,
    title: row.title,
    body: row.body ?? "",
    createdBy: row.created_by ?? "",
    resolvedBy: row.resolved_by ?? "",
    createdAt: row.created_at?.toISOString?.() ?? row.created_at,
    updatedAt: row.updated_at?.toISOString?.() ?? row.updated_at,
  };
}

export async function getJourneyPostTrip(journeyId) {
  const journey = await getJourneyById(journeyId);
  if (!journey) return { error: "Journey not found.", status: 404 };
  const pool = getPool();
  if (!pool) return { journey, feedback: null, changes: [] };

  const fb = await pool.query(`SELECT * FROM crm_journey_feedback WHERE journey_id = $1`, [
    journeyId,
  ]);
  const changes = await pool.query(
    `SELECT * FROM crm_journey_change_requests WHERE journey_id = $1 ORDER BY created_at DESC LIMIT 30`,
    [journeyId],
  );
  return {
    journey,
    feedback: mapFeedback(fb.rows[0]),
    changes: changes.rows.map(mapChange),
  };
}

export async function upsertJourneyFeedback(journeyId, body, actorId = "") {
  const journey = await getJourneyById(journeyId);
  if (!journey) return { error: "Journey not found.", status: 404 };
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };

  const nps = body.nps != null ? Math.min(10, Math.max(0, Number(body.nps))) : null;
  const summary = String(body.summary ?? "").slice(0, 4000);
  const ratings = body.ratings && typeof body.ratings === "object" ? body.ratings : {};
  const nextTripInterest = String(body.nextTripInterest ?? body.next_trip_interest ?? "").slice(
    0,
    500,
  );
  const source = String(body.source ?? "staff").slice(0, 40);
  const capturedAt = body.capturedAt ? new Date(body.capturedAt) : new Date();

  await pool.query(
    `INSERT INTO crm_journey_feedback (
       journey_id, nps, summary, ratings, next_trip_interest, source, captured_at, updated_at
     ) VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7,NOW())
     ON CONFLICT (journey_id) DO UPDATE SET
       nps = EXCLUDED.nps,
       summary = EXCLUDED.summary,
       ratings = EXCLUDED.ratings,
       next_trip_interest = EXCLUDED.next_trip_interest,
       source = EXCLUDED.source,
       captured_at = EXCLUDED.captured_at,
       updated_at = NOW()`,
    [
      journeyId,
      nps,
      summary,
      JSON.stringify(ratings),
      nextTripInterest,
      source,
      capturedAt,
    ],
  );

  await logCrmActivity({
    travellerId: journey.travellerId,
    channel: "system",
    outcome: "post_trip_feedback",
    note: summary.slice(0, 500),
    authorId: actorId,
  });

  if (nps != null && nps >= 9 && journey.ownerId) {
    await awardXp(journey.ownerId, "qualification_complete", journeyId, 25).catch(() => {});
  }

  const fb = await pool.query(`SELECT * FROM crm_journey_feedback WHERE journey_id = $1`, [
    journeyId,
  ]);
  return { feedback: mapFeedback(fb.rows[0]) };
}

export async function closeJourneyPostTrip(journeyId, actorId = "") {
  const journey = await getJourneyById(journeyId);
  if (!journey) return { error: "Journey not found.", status: 404 };
  if (journey.journeyStatus === "Complete") {
    return { journey, alreadyClosed: true };
  }
  const result = await patchJourney(journeyId, { journeyStatus: "Complete" }, actorId);
  if (result.error) return result;
  await writeCrmAudit({
    actorId,
    action: "journey_close_post_trip",
    entityType: "journey",
    entityId: journeyId,
    after: { journeyStatus: "Complete" },
  });
  return { journey: result.journey };
}

export async function listJourneyChangeRequests(journeyId) {
  const pool = getPool();
  if (!pool) return [];
  const result = await pool.query(
    `SELECT * FROM crm_journey_change_requests WHERE journey_id = $1 ORDER BY created_at DESC`,
    [journeyId],
  );
  return result.rows.map(mapChange);
}

const CHANGE_KINDS = new Set([
  "date_change",
  "cancellation",
  "upgrade",
  "downgrade",
  "traveller_change",
  "other",
]);

export async function createJourneyChangeRequest(journeyId, body, actorId = "") {
  const journey = await getJourneyById(journeyId);
  if (!journey) return { error: "Journey not found.", status: 404 };
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };

  const kind = String(body.kind ?? "other").toLowerCase();
  if (!CHANGE_KINDS.has(kind)) {
    return { error: `kind must be one of ${[...CHANGE_KINDS].join(", ")}`, status: 400 };
  }
  const title = String(body.title ?? "").trim() || `Change · ${kind.replace(/_/g, " ")}`;
  const note = String(body.body ?? body.note ?? "").slice(0, 4000);
  const id = randomUUID();

  await pool.query(
    `INSERT INTO crm_journey_change_requests (id, journey_id, kind, status, title, body, created_by)
     VALUES ($1,$2,$3,'open',$4,$5,$6)`,
    [id, journeyId, kind, title.slice(0, 240), note, actorId],
  );

  await logCrmActivity({
    travellerId: journey.travellerId,
    channel: "system",
    outcome: "amendment",
    note: title,
    authorId: actorId,
  });

  const row = await pool.query(`SELECT * FROM crm_journey_change_requests WHERE id = $1`, [id]);
  return { change: mapChange(row.rows[0]) };
}

export async function patchJourneyChangeRequest(changeId, body, actorId = "") {
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };
  const status = body.status != null ? String(body.status).trim() : null;
  const allowed = new Set(["open", "in_review", "approved", "rejected", "done"]);
  if (status && !allowed.has(status)) {
    return { error: "Invalid status.", status: 400 };
  }
  const fields = [];
  const params = [changeId];
  if (status) {
    params.push(status);
    fields.push(`status = $${params.length}`);
    if (status === "done" || status === "rejected" || status === "approved") {
      params.push(actorId);
      fields.push(`resolved_by = $${params.length}`);
    }
  }
  if (!fields.length) return { error: "Nothing to update.", status: 400 };
  fields.push("updated_at = NOW()");
  const result = await pool.query(
    `UPDATE crm_journey_change_requests SET ${fields.join(", ")} WHERE id = $1 RETURNING *`,
    params,
  );
  if (!result.rows[0]) return { error: "Not found.", status: 404 };
  const change = mapChange(result.rows[0]);
  if (change.kind === "cancellation" && status === "approved") {
    void (async () => {
      try {
        const { runAutomation } = await import("./crmAutomationEngine.js");
        await runAutomation("D9", {
          triggerKind: "event",
          idempotencyKey: `D9:cancel:${changeId}`,
          ctx: { journeyId: change.journeyId, changeRequestId: changeId },
        });
      } catch (err) {
        console.error("D9 refund automation error", err);
      }
    })();
  }
  return { change };
}

export { JOURNEY_STATUSES };
import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";
import { logCrmActivity } from "./crmActivities.js";
import { writeCrmAudit } from "./crmAudit.js";
import { getJourneyById, getJourneyByLegacyDealId } from "./journeys.js";
import { nextTripIssueNumber } from "./crmSequences.js";
import { createCrmTask } from "./crmTasks.js";

const CATEGORIES = new Set([
  "hotel",
  "transfer",
  "activity",
  "flight",
  "health",
  "documents",
  "money",
  "other",
]);

const SEVERITIES = new Set(["inconvenience", "day_affected", "safety"]);

const STATUSES = new Set(["open", "in_progress", "resolved", "closed"]);

function slaHoursForSeverity(severity) {
  if (severity === "safety") return 1;
  if (severity === "day_affected") return 2;
  return 24;
}

function timelineEntry(actorId, note) {
  const at = new Date().toISOString();
  const time = at.slice(11, 16);
  return { at, time, actorId: actorId || "system", note: String(note ?? "").slice(0, 2000) };
}

export function mapTripIssue(row) {
  if (!row) return null;
  const timeline = Array.isArray(row.timeline) ? row.timeline : row.timeline ?? [];
  return {
    id: row.id,
    issueNumber: row.issue_number,
    journeyId: row.journey_id,
    category: row.category,
    severity: row.severity,
    title: row.title,
    description: row.description ?? "",
    reportedVia: row.reported_via ?? "phone",
    partnerName: row.partner_name ?? "",
    status: row.status,
    ownerId: row.owner_id ?? "",
    resolution: row.resolution ?? "",
    timeline: typeof timeline === "string" ? JSON.parse(timeline) : timeline,
    slaDueAt: row.sla_due_at?.toISOString?.() ?? row.sla_due_at ?? null,
    slaMet: row.sla_met ?? null,
    escalatedAt: row.escalated_at?.toISOString?.() ?? row.escalated_at ?? null,
    resolvedAt: row.resolved_at?.toISOString?.() ?? row.resolved_at ?? null,
    createdBy: row.created_by ?? "",
    createdAt: row.created_at?.toISOString?.() ?? row.created_at,
    updatedAt: row.updated_at?.toISOString?.() ?? row.updated_at,
    journeyNumber: row.journey_number ?? null,
    travellerName: row.traveller_name ?? null,
    destinationLabel: row.destination_label ?? null,
  };
}

export async function listTripIssues({ status, journeyId, openOnly = false } = {}) {
  const pool = getPool();
  if (!pool) return [];
  const params = [];
  const clauses = [];
  if (journeyId) {
    params.push(journeyId);
    clauses.push(`i.journey_id = $${params.length}`);
  }
  if (openOnly) {
    clauses.push(`i.status IN ('open', 'in_progress')`);
  } else if (status) {
    params.push(status);
    clauses.push(`i.status = $${params.length}`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const result = await pool.query(
    `SELECT i.*, j.journey_number, j.destination_label, tr.name AS traveller_name
     FROM crm_journey_trip_issues i
     JOIN journeys j ON j.id = i.journey_id
     LEFT JOIN travellers tr ON tr.id = j.traveller_id
     ${where}
     ORDER BY
       CASE WHEN i.status IN ('open', 'in_progress') THEN 0 ELSE 1 END,
       i.sla_due_at ASC NULLS LAST,
       i.created_at DESC
     LIMIT 80`,
    params,
  );
  return result.rows.map(mapTripIssue);
}

export async function getTripIssueById(issueId) {
  const pool = getPool();
  if (!pool) return null;
  const result = await pool.query(
    `SELECT i.*, j.journey_number, j.destination_label, tr.name AS traveller_name
     FROM crm_journey_trip_issues i
     JOIN journeys j ON j.id = i.journey_id
     LEFT JOIN travellers tr ON tr.id = j.traveller_id
     WHERE i.id = $1`,
    [issueId],
  );
  return mapTripIssue(result.rows[0]);
}

export async function createTripIssue(body, actorId = "") {
  const journeyId = body.journeyId ?? body.journey_id;
  let journey = journeyId ? await getJourneyById(journeyId) : null;
  if (!journey && body.dealId) {
    journey = await getJourneyByLegacyDealId(body.dealId);
  }
  if (!journey) return { error: "Journey not found.", status: 404 };

  const category = String(body.category ?? "other").toLowerCase();
  if (!CATEGORIES.has(category)) {
    return { error: `category must be one of ${[...CATEGORIES].join(", ")}`, status: 400 };
  }
  const severity = String(body.severity ?? "day_affected").toLowerCase();
  if (!SEVERITIES.has(severity)) {
    return { error: `severity must be one of ${[...SEVERITIES].join(", ")}`, status: 400 };
  }
  const description = String(body.description ?? body.note ?? "").trim();
  if (!description) return { error: "description is required.", status: 400 };

  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };

  const defaultTitle = {
    hotel: "Hotel or room issue",
    transfer: "Transfer issue",
    activity: "Activity issue",
    flight: "Flight issue",
    health: "Health or safety concern",
    documents: "Lost documents",
    money: "Payment or refund",
    other: "Trip issue",
  }[category];
  const title = String(body.title ?? "").trim() || defaultTitle;
  const reportedVia = String(body.reportedVia ?? body.reported_via ?? "phone").slice(0, 40);
  const partnerName = String(body.partnerName ?? body.partner_name ?? "").slice(0, 200);
  const ownerId = String(body.ownerId ?? journey.ownerId ?? actorId).slice(0, 120);
  const issueNumber = await nextTripIssueNumber();
  const id = randomUUID();
  const slaDue = new Date(Date.now() + slaHoursForSeverity(severity) * 60 * 60 * 1000);
  const initialTimeline = [timelineEntry(actorId, description)];

  await pool.query(
    `INSERT INTO crm_journey_trip_issues (
       id, issue_number, journey_id, category, severity, title, description,
       reported_via, partner_name, status, owner_id, timeline, sla_due_at, created_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'open',$10,$11::jsonb,$12,$13)`,
    [
      id,
      issueNumber,
      journey.id,
      category,
      severity,
      title.slice(0, 240),
      description.slice(0, 8000),
      reportedVia,
      partnerName,
      ownerId,
      JSON.stringify(initialTimeline),
      slaDue,
      actorId,
    ],
  );

  const travellerId = journey.travellerId;
  await logCrmActivity({
    travellerId,
    channel: reportedVia,
    outcome: "trip_issue",
    note: `${issueNumber}: ${title}`,
    authorId: actorId,
  });

  if (severity === "safety") {
    await createCrmTask(
      {
        ownerId,
        journeyId: journey.id,
        travellerId,
        title: `H4: Safety issue ${issueNumber}`,
        taskType: "To-do",
        priority: "high",
        dueAt: slaDue.toISOString(),
        description: title,
      },
      actorId || "automation",
    ).catch(() => {});
  }

  await writeCrmAudit({
    actorId,
    action: "create_trip_issue",
    entityType: "journey",
    entityId: journey.id,
    after: { issueNumber, severity, category },
  });

  return { issue: await getTripIssueById(id) };
}

export async function patchTripIssue(issueId, body, actorId = "") {
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };
  const existing = await getTripIssueById(issueId);
  if (!existing) return { error: "Not found.", status: 404 };

  const fields = [];
  const params = [issueId];
  let timeline = [...(existing.timeline ?? [])];

  const status = body.status != null ? String(body.status).trim() : null;
  if (status) {
    if (!STATUSES.has(status)) return { error: "Invalid status.", status: 400 };
    params.push(status);
    fields.push(`status = $${params.length}`);
    if (status === "in_progress" && existing.status === "open") {
      timeline.push(timelineEntry(actorId, "Marked in progress."));
    }
    if (status === "resolved" || status === "closed") {
      params.push(new Date());
      fields.push(`resolved_at = $${params.length}`);
      const resolution = String(body.resolution ?? existing.resolution ?? "").trim();
      if (resolution) {
        params.push(resolution.slice(0, 4000));
        fields.push(`resolution = $${params.length}`);
        timeline.push(timelineEntry(actorId, `Resolution: ${resolution.slice(0, 500)}`));
      }
      if (existing.slaDueAt) {
        const met = new Date() <= new Date(existing.slaDueAt);
        params.push(met);
        fields.push(`sla_met = $${params.length}`);
      }
    }
  }

  if (body.resolution != null && !status) {
    params.push(String(body.resolution).slice(0, 4000));
    fields.push(`resolution = $${params.length}`);
  }

  if (body.note) {
    timeline.push(timelineEntry(actorId, body.note));
  }

  if (timeline.length !== (existing.timeline ?? []).length) {
    params.push(JSON.stringify(timeline));
    fields.push(`timeline = $${params.length}::jsonb`);
  }

  if (!fields.length) return { error: "Nothing to update.", status: 400 };
  fields.push("updated_at = NOW()");

  await pool.query(
    `UPDATE crm_journey_trip_issues SET ${fields.join(", ")} WHERE id = $1`,
    params,
  );
  return { issue: await getTripIssueById(issueId) };
}

export async function countOpenTripIssues() {
  const pool = getPool();
  if (!pool) return { open: 0, nextSlaDueAt: null };
  const result = await pool.query(
    `SELECT COUNT(*)::int AS n, MIN(sla_due_at) AS next_due
     FROM crm_journey_trip_issues
     WHERE status IN ('open', 'in_progress')`,
  );
  const row = result.rows[0];
  return {
    open: row?.n ?? 0,
    nextSlaDueAt: row?.next_due?.toISOString?.() ?? row?.next_due ?? null,
  };
}
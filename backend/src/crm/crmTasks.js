import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";
import { CRM_TASK_TYPES, CRM_TASK_STATUSES } from "./crmPipelineMap.js";

function mapTaskRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    taskType: row.task_type,
    title: row.title,
    dueAt: row.due_at ? new Date(row.due_at).toISOString() : null,
    reminder: row.reminder,
    priority: row.priority,
    ownerId: row.owner_id,
    travellerId: row.traveller_id,
    journeyId: row.journey_id,
    journeyNumber: row.journey_number ?? null,
    travellerName: row.traveller_name ?? null,
    channel: row.channel,
    status: row.status,
    description: row.description,
    completedAt: row.completed_at ? new Date(row.completed_at).toISOString() : null,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
  };
}

const TASK_LIST_FROM = `
  FROM crm_tasks t
  LEFT JOIN travellers tr ON tr.id = t.traveller_id
  LEFT JOIN journeys j ON j.id = t.journey_id
`;

function activeStatuses(statusFilter) {
  const raw = String(statusFilter ?? "active").trim();
  if (raw === "all") return null;
  if (raw === "open") return ["open"];
  if (raw === "active") return ["open", "in_progress"];
  return [raw];
}

export async function listCrmTasks({
  ownerIds = [],
  dueBefore = null,
  status = "active",
} = {}) {
  const pool = getPool();
  if (!pool) return [];
  const statuses = activeStatuses(status);
  const params = [];
  const clauses = [];
  if (statuses?.length === 1) {
    params.push(statuses[0]);
    clauses.push(`t.status = $${params.length}`);
  } else if (statuses?.length) {
    params.push(statuses);
    clauses.push(`t.status = ANY($${params.length}::text[])`);
  }
  if (ownerIds.length) {
    params.push(ownerIds);
    clauses.push(`t.owner_id = ANY($${params.length}::text[])`);
  }
  if (dueBefore) {
    params.push(dueBefore);
    clauses.push(`t.due_at IS NOT NULL AND t.due_at <= $${params.length}`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const result = await pool.query(
    `SELECT t.*, tr.name AS traveller_name, j.journey_number
     ${TASK_LIST_FROM}
     ${where}
     ORDER BY t.due_at ASC NULLS LAST`,
    params,
  );
  return result.rows.map(mapTaskRow);
}

export async function listCrmTasksForTraveller(travellerId, { status = "active" } = {}) {
  const pool = getPool();
  if (!pool) return [];
  const id = String(travellerId ?? "").trim();
  if (!id) return [];
  const statuses = activeStatuses(status);
  const params = [id];
  let statusClause = "";
  if (statuses?.length === 1) {
    params.push(statuses[0]);
    statusClause = ` AND t.status = $${params.length}`;
  } else if (statuses?.length) {
    params.push(statuses);
    statusClause = ` AND t.status = ANY($${params.length}::text[])`;
  }
  const result = await pool.query(
    `SELECT t.*, tr.name AS traveller_name, j.journey_number
     ${TASK_LIST_FROM}
     WHERE t.traveller_id = $1${statusClause}
     ORDER BY t.due_at ASC NULLS LAST`,
    params,
  );
  return result.rows.map(mapTaskRow);
}

export async function resolveTaskOwnerIds(adminUser, scope = "me") {
  const { getCrmProfileForAdminUser, teamMemberUsernames } = await import("./crmPermissions.js");
  const profile = await getCrmProfileForAdminUser(adminUser);
  const username = adminUser.username;
  let ownerIds = [username];
  if (scope === "team" && profile?.teamId) {
    const team = await teamMemberUsernames(profile.teamId);
    ownerIds = team.length ? team : ownerIds;
  }
  return ownerIds;
}

export async function createCrmTask(body, actorId = "") {
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };

  const taskType = String(body.taskType ?? "To-do");
  if (!CRM_TASK_TYPES.includes(taskType)) {
    return { error: "Invalid task type.", status: 400 };
  }
  const title = String(body.title ?? "").trim();
  if (!title) return { error: "Title is required.", status: 400 };

  const id = randomUUID();
  const result = await pool.query(
    `INSERT INTO crm_tasks (
      id, task_type, title, due_at, reminder, priority, owner_id, traveller_id, journey_id,
      channel, status, description, created_by, updated_by
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'open',$11,$12,$12)
    RETURNING *`,
    [
      id,
      taskType,
      title,
      body.dueAt ?? null,
      String(body.reminder ?? "none"),
      String(body.priority ?? "normal"),
      String(body.ownerId ?? actorId),
      body.travellerId ?? null,
      body.journeyId ?? null,
      String(body.channel ?? ""),
      String(body.description ?? ""),
      actorId,
    ],
  );
  return { task: mapTaskRow(result.rows[0]) };
}

export async function getCrmTaskById(taskId) {
  const pool = getPool();
  if (!pool) return null;
  const result = await pool.query(`SELECT * FROM crm_tasks WHERE id = $1`, [taskId]);
  return mapTaskRow(result.rows[0]);
}

export async function cancelCrmTask(taskId, { actorId = "", reason = "" } = {}) {
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };
  const task = await getCrmTaskById(taskId);
  if (!task) return { error: "Task not found.", status: 404 };
  if (task.status === "done" || task.status === "cancelled") {
    return { error: "Task is already closed.", status: 400 };
  }
  const note = String(reason ?? "").trim();
  await pool.query(
    `UPDATE crm_tasks
     SET status = 'cancelled',
         completed_at = NOW(),
         updated_at = NOW(),
         updated_by = $2,
         description = CASE WHEN $3 <> '' THEN TRIM(CONCAT(COALESCE(description, ''), E'\\n[Cancelled] ', $3)) ELSE description END
     WHERE id = $1`,
    [taskId, actorId, note],
  );
  return { task: await getCrmTaskById(taskId) };
}

export async function completeCrmTask(taskId, { actorId = "", skipDisposition = false } = {}) {
  const pool = getPool();
  if (!pool) return null;
  if (!CRM_TASK_STATUSES.includes("done")) return null;
  await pool.query(
    `UPDATE crm_tasks SET status = 'done', completed_at = NOW(), updated_at = NOW(), updated_by = $2
     WHERE id = $1`,
    [taskId, actorId],
  );
  return { ok: true, skipDisposition };
}

/** Follow-up tasks require a disposition (same payload as traveller disposition). */
export async function completeCrmTaskWithDisposition(taskId, dispositionBody, actor) {
  const task = await getCrmTaskById(taskId);
  if (!task) return { error: "Task not found.", status: 404 };
  if (task.status === "done" || task.status === "cancelled") {
    return { error: "Task is already closed.", status: 400 };
  }

  const requiresDisposition =
    task.taskType === "Follow-up" || String(task.title ?? "").startsWith("B7:");
  if (requiresDisposition && !skipDispositionPayload(dispositionBody)) {
    return {
      error: "Log channel, outcome, and follow-up before completing this task.",
      status: 400,
      requiresDisposition: true,
    };
  }

  if (requiresDisposition && task.travellerId) {
    const { applyTravellerDisposition } = await import("./crmDispositions.js");
    const result = await applyTravellerDisposition(
      task.travellerId,
      { ...dispositionBody, taskId: task.id },
      actor,
    );
    if (result.error) return result;
    return { task: await getCrmTaskById(taskId), traveller: result.traveller };
  }

  const actorId = actor?.username ?? "";
  await completeCrmTask(taskId, { actorId, skipDisposition: true });
  if (actorId) {
    const { awardXp } = await import("./crmGamification.js");
    await awardXp(actorId, "task_completed", taskId).catch(() => {});
  }
  return { task: await getCrmTaskById(taskId) };
}

function skipDispositionPayload(body) {
  if (!body || typeof body !== "object") return false;
  return Boolean(body.channel && body.outcome);
}

export async function countTasksDoneToday(ownerIds = []) {
  const pool = getPool();
  if (!pool) return { done: 0, due: 0 };
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const params = [start];
  let ownerFilter = "";
  if (ownerIds.length) {
    params.push(ownerIds);
    ownerFilter = ` AND owner_id = ANY($${params.length}::text[])`;
  }
  const done = await pool.query(
    `SELECT COUNT(*)::int AS n FROM crm_tasks WHERE status = 'done' AND completed_at >= $1${ownerFilter}`,
    params,
  );
  const due = await pool.query(
    `SELECT COUNT(*)::int AS n FROM crm_tasks WHERE status IN ('open','in_progress')
     AND due_at >= $1 AND due_at < $1::timestamptz + interval '1 day'${ownerFilter}`,
    params,
  );
  return { done: done.rows[0]?.n ?? 0, due: due.rows[0]?.n ?? 0 };
}
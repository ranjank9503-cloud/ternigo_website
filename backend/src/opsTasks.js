import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { OPS_TASK_TYPES } from "./opsManagement.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const tasksFile = join(dataDir, "ops-tasks.json");

function loadJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf8"));
}

function saveJson(path, data) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2));
}

function mapTaskRow(row) {
  return {
    id: row.id,
    tripOperationId: row.trip_operation_id ?? row.tripOperationId,
    taskType: row.task_type ?? row.taskType,
    title: row.title ?? "",
    status: row.status ?? "open",
    dueAt: row.due_at ? row.due_at.toISOString() : row.dueAt ?? null,
    escalatedAt: row.escalated_at ? row.escalated_at.toISOString() : row.escalatedAt ?? null,
    assignedTo: row.assigned_to ?? row.assignedTo ?? "",
    notes: row.notes ?? "",
    metadata: row.metadata ?? {},
    completedAt: row.completed_at ? row.completed_at.toISOString() : row.completedAt ?? null,
    createdAt: row.created_at.toISOString?.() ?? row.createdAt,
    updatedAt: row.updated_at.toISOString?.() ?? row.updatedAt,
  };
}

export async function listOpsTasks(filters = {}) {
  const tripOperationId = String(filters.tripOperationId ?? "").trim();
  const status = String(filters.status ?? "").trim();
  const overdueOnly = filters.overdue === true || filters.overdue === "true";
  const pool = getPool();
  const now = new Date();

  if (!pool) {
    let rows = loadJson(tasksFile, []);
    if (tripOperationId) rows = rows.filter((t) => t.tripOperationId === tripOperationId);
    if (status) rows = rows.filter((t) => t.status === status);
    if (overdueOnly) {
      rows = rows.filter(
        (t) =>
          t.status === "open" && t.dueAt && new Date(t.dueAt) < now,
      );
    }
    return rows
      .sort((a, b) => new Date(a.dueAt ?? 0) - new Date(b.dueAt ?? 0))
      .map(mapTaskRow);
  }

  const clauses = [];
  const params = [];
  if (tripOperationId) {
    params.push(tripOperationId);
    clauses.push(`trip_operation_id = $${params.length}`);
  }
  if (status) {
    params.push(status);
    clauses.push(`status = $${params.length}`);
  }
  if (overdueOnly) {
    params.push(now);
    clauses.push(`status = 'open' AND due_at IS NOT NULL AND due_at < $${params.length}`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const result = await pool.query(
    `SELECT * FROM ops_tasks ${where} ORDER BY due_at ASC NULLS LAST, created_at DESC`,
    params,
  );
  return result.rows.map(mapTaskRow);
}

export async function createOpsTask(input) {
  const tripOperationId = String(input.tripOperationId ?? "").trim();
  const taskType = String(input.taskType ?? "").trim();
  if (!tripOperationId || !taskType) {
    return { error: "tripOperationId and taskType are required.", status: 400 };
  }

  const title =
    String(input.title ?? "").trim() || OPS_TASK_TYPES[taskType] || taskType;
  const dueAt = input.dueAt ? new Date(input.dueAt) : null;
  const hoursAhead = Number(input.dueInHours ?? 24);
  const due =
    dueAt && !Number.isNaN(dueAt.getTime())
      ? dueAt.toISOString()
      : new Date(Date.now() + hoursAhead * 60 * 60 * 1000).toISOString();

  const id = randomUUID();
  const now = new Date().toISOString();
  const task = {
    id,
    tripOperationId,
    taskType,
    title,
    status: "open",
    dueAt: due,
    escalatedAt: null,
    assignedTo: String(input.assignedTo ?? "").trim(),
    notes: String(input.notes ?? "").trim(),
    metadata: input.metadata ?? {},
    completedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  const pool = getPool();
  if (!pool) {
    const all = loadJson(tasksFile, []);
    all.push(task);
    saveJson(tasksFile, all);
    return { task: mapTaskRow(task) };
  }

  await pool.query(
    `INSERT INTO ops_tasks (
       id, trip_operation_id, task_type, title, status, due_at,
       assigned_to, notes, metadata, created_at, updated_at
     ) VALUES ($1,$2,$3,$4,'open',$5,$6,$7,$8::jsonb,$9,$9)`,
    [
      id,
      tripOperationId,
      taskType,
      title,
      due,
      task.assignedTo,
      task.notes,
      JSON.stringify(task.metadata),
      now,
    ],
  );
  return { task: mapTaskRow(task) };
}

export async function completeOpsTask(taskId, body = {}) {
  const pool = getPool();
  const now = new Date().toISOString();
  const notes = body.notes !== undefined ? String(body.notes).trim() : undefined;

  if (!pool) {
    const all = loadJson(tasksFile, []);
    const idx = all.findIndex((t) => t.id === taskId);
    if (idx < 0) return { error: "Task not found.", status: 404 };
    all[idx].status = "done";
    all[idx].completedAt = now;
    all[idx].updatedAt = now;
    if (notes !== undefined) all[idx].notes = notes;
    saveJson(tasksFile, all);
    return { task: mapTaskRow(all[idx]) };
  }

  const existing = await pool.query(`SELECT id FROM ops_tasks WHERE id = $1`, [taskId]);
  if (!existing.rows[0]) return { error: "Task not found.", status: 404 };

  await pool.query(
    `UPDATE ops_tasks SET status = 'done', completed_at = $2, updated_at = $2,
      notes = CASE WHEN $3::text IS NULL THEN notes ELSE $3 END
     WHERE id = $1`,
    [taskId, now, notes ?? null],
  );
  const row = await pool.query(`SELECT * FROM ops_tasks WHERE id = $1`, [taskId]);
  return { task: mapTaskRow(row.rows[0]) };
}

export async function markTaskEscalated(taskId) {
  const pool = getPool();
  const now = new Date().toISOString();
  if (!pool) {
    const all = loadJson(tasksFile, []);
    const idx = all.findIndex((t) => t.id === taskId);
    if (idx < 0) return;
    all[idx].escalatedAt = now;
    all[idx].updatedAt = now;
    saveJson(tasksFile, all);
    return;
  }
  await pool.query(
    `UPDATE ops_tasks SET escalated_at = $2, updated_at = $2 WHERE id = $1 AND escalated_at IS NULL`,
    [taskId, now],
  );
}

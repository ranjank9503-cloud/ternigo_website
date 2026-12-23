import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";

export async function writeCrmAudit({
  actorId = "",
  action,
  entityType,
  entityId,
  before = null,
  after = null,
  ip = "",
}) {
  const pool = getPool();
  if (!pool) return;
  await pool.query(
    `INSERT INTO crm_audit_entries (id, actor_id, action, entity_type, entity_id, before_state, after_state, ip)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8)`,
    [
      randomUUID(),
      String(actorId),
      String(action),
      String(entityType),
      String(entityId),
      before ? JSON.stringify(before) : null,
      after ? JSON.stringify(after) : null,
      String(ip ?? ""),
    ],
  );
}
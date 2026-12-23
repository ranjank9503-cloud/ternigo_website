import { getPool } from "../db.js";

export async function isAutomationPaused(code, { travellerId = "", teamId = "" } = {}) {
  const pool = getPool();
  if (!pool) return false;

  const result = await pool.query(
    `SELECT 1 FROM crm_automation_pauses
     WHERE automation_code = $1
       AND (
         (scope_type = 'global' AND scope_id = '')
         OR (scope_type = 'traveller' AND scope_id = $2 AND $2 <> '')
         OR (scope_type = 'team' AND scope_id = $3 AND $3 <> '')
       )
       AND (paused_until IS NULL OR paused_until > NOW())
     LIMIT 1`,
    [code, travellerId, teamId],
  );
  return result.rows.length > 0;
}

export async function listAutomationPauses({ code, scopeType, scopeId } = {}) {
  const pool = getPool();
  if (!pool) return [];
  const params = [];
  const clauses = [];
  if (code) {
    params.push(code);
    clauses.push(`automation_code = $${params.length}`);
  }
  if (scopeType) {
    params.push(scopeType);
    clauses.push(`scope_type = $${params.length}`);
  }
  if (scopeId) {
    params.push(scopeId);
    clauses.push(`scope_id = $${params.length}`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const result = await pool.query(
    `SELECT automation_code, scope_type, scope_id, paused_until, reason, created_at
     FROM crm_automation_pauses ${where}
     ORDER BY created_at DESC`,
    params,
  );
  return result.rows.map((r) => ({
    automationCode: r.automation_code,
    scopeType: r.scope_type,
    scopeId: r.scope_id,
    pausedUntil: r.paused_until ? new Date(r.paused_until).toISOString() : null,
    reason: r.reason ?? "",
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
  }));
}

export async function upsertAutomationPause(body, actorId = "") {
  const pool = getPool();
  if (!pool) return { error: "Database not configured.", status: 503 };

  const automationCode = String(body.automationCode ?? body.code ?? "").trim();
  const scopeType = String(body.scopeType ?? "traveller").trim();
  const scopeId = String(body.scopeId ?? "").trim();
  if (!automationCode) return { error: "automationCode is required.", status: 400 };
  if (scopeType !== "global" && !scopeId) {
    return { error: "scopeId is required for traveller/team pause.", status: 400 };
  }

  await pool.query(
    `INSERT INTO crm_automation_pauses (
      automation_code, scope_type, scope_id, paused_until, reason
    ) VALUES ($1,$2,$3,$4,$5)
    ON CONFLICT (automation_code, scope_type, scope_id) DO UPDATE SET
      paused_until = EXCLUDED.paused_until,
      reason = EXCLUDED.reason`,
    [
      automationCode,
      scopeType,
      scopeType === "global" ? "" : scopeId,
      body.pausedUntil ?? null,
      String(body.reason ?? `Paused by ${actorId}`).slice(0, 500),
    ],
  );
  return { ok: true };
}

export async function deleteAutomationPause(body) {
  const pool = getPool();
  if (!pool) return { error: "Database not configured.", status: 503 };
  const automationCode = String(body.automationCode ?? "").trim();
  const scopeType = String(body.scopeType ?? "").trim();
  const scopeId = String(body.scopeId ?? "").trim();
  await pool.query(
    `DELETE FROM crm_automation_pauses
     WHERE automation_code = $1 AND scope_type = $2 AND scope_id = $3`,
    [automationCode, scopeType, scopeId],
  );
  return { ok: true };
}
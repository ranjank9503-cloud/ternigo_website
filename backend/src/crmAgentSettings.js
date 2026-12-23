import { getPool } from "./db.js";
import { syncCrmAgentsFromAdminUsers, mapAgentRowWithCapacity } from "./crmAgents.js";
import { countEffectiveLoadsForAgents } from "./crmAgentCapacity.js";
import { listAssignmentPools } from "./crmAssignmentPools.js";
import { CRM_AGENT_COLUMNS_SQL } from "./crmAgentRow.js";
import {
  getCrmAutoAssignConfig,
  normalizeCrmAutoAssignConfig,
  updateCrmAutoAssignConfig,
} from "./crmAutoAssignConfig.js";

function parseMaxActiveLeads(input) {
  if (input === null) return null;
  if (input === undefined) return undefined;
  if (input === "") return null;
  const n = Number(input);
  if (!Number.isFinite(n) || n < 1) {
    return { error: "maxActiveLeads must be a positive integer or null for unlimited.", status: 400 };
  }
  return Math.round(n);
}

export async function listCrmAgentSettings() {
  const pool = getPool();
  const config = await getCrmAutoAssignConfig();

  if (!pool) {
    return { agents: [], autoAssign: config, fileMode: true };
  }

  await syncCrmAgentsFromAdminUsers(pool);
  const result = await pool.query(
    `SELECT ${CRM_AGENT_COLUMNS_SQL}
     FROM crm_agents
     ORDER BY is_team_lead DESC, sort_order ASC, id ASC`,
  );

  const loads = await countEffectiveLoadsForAgents(
    result.rows.map((r) => r.id),
    config,
  );
  const agents = result.rows.map((row) =>
    mapAgentRowWithCapacity(row, loads[row.id] ?? 0, config),
  );
  const pools = await listAssignmentPools();

  return { agents, autoAssign: config, pools };
}

/** @param {string} agentId @param {object} body */
export async function patchCrmAgentSettings(agentId, body = {}) {
  const id = String(agentId ?? "").trim();
  if (!id) return { error: "Agent id is required.", status: 400 };

  const pool = getPool();
  if (!pool) {
    return { error: "Agent settings require database (DATABASE_URL).", status: 503 };
  }

  const existing = await pool.query(`SELECT id, is_team_lead FROM crm_agents WHERE id = $1`, [id]);
  if (existing.rows.length === 0) {
    return { error: "Agent not found.", status: 404 };
  }
  if (existing.rows[0].is_team_lead) {
    return { error: "Team lead settings are managed via environment defaults.", status: 400 };
  }

  const maxParsed = body.maxActiveLeads !== undefined ? parseMaxActiveLeads(body.maxActiveLeads) : undefined;
  if (maxParsed && typeof maxParsed === "object" && maxParsed.error) return maxParsed;

  const sets = [];
  const params = [id];
  let i = 2;

  if (maxParsed !== undefined) {
    sets.push(`max_active_leads = $${i}`);
    params.push(maxParsed);
    i += 1;
  }
  if (body.autoAssignEnabled !== undefined) {
    sets.push(`auto_assign_enabled = $${i}`);
    params.push(Boolean(body.autoAssignEnabled));
    i += 1;
  }
  if (body.weight !== undefined) {
    const w = Number(body.weight);
    if (!Number.isFinite(w) || w < 1) {
      return { error: "weight must be at least 1.", status: 400 };
    }
    sets.push(`weight = $${i}`);
    params.push(Math.round(w));
    i += 1;
  }
  if (body.sortOrder !== undefined) {
    const so = Number(body.sortOrder);
    if (!Number.isFinite(so)) {
      return { error: "sortOrder must be a number.", status: 400 };
    }
    sets.push(`sort_order = $${i}`);
    params.push(Math.round(so));
    i += 1;
  }
  if (body.isActive !== undefined) {
    sets.push(`is_active = $${i}`);
    params.push(Boolean(body.isActive));
    i += 1;
  }
  if (body.assignmentPoolId !== undefined) {
    sets.push(`assignment_pool_id = $${i}`);
    params.push(String(body.assignmentPoolId).trim() || "default");
    i += 1;
  }
  if (body.allowedDestinations !== undefined) {
    sets.push(`allowed_destinations = $${i}::jsonb`);
    params.push(JSON.stringify(normalizeStringList(body.allowedDestinations)));
    i += 1;
  }
  if (body.excludedDestinations !== undefined) {
    sets.push(`excluded_destinations = $${i}::jsonb`);
    params.push(JSON.stringify(normalizeStringList(body.excludedDestinations)));
    i += 1;
  }
  if (body.allowedLeadTiers !== undefined) {
    sets.push(`allowed_lead_tiers = $${i}::jsonb`);
    params.push(JSON.stringify(normalizeStringList(body.allowedLeadTiers)));
    i += 1;
  }
  if (body.agentLevel !== undefined) {
    const level = String(body.agentLevel).trim();
    if (!["any", "junior", "senior"].includes(level)) {
      return { error: "agentLevel must be any, junior, or senior.", status: 400 };
    }
    sets.push(`agent_level = $${i}`);
    params.push(level);
    i += 1;
  }
  if (body.locale !== undefined) {
    sets.push(`locale = $${i}`);
    params.push(String(body.locale).trim());
    i += 1;
  }
  if (body.timezone !== undefined) {
    sets.push(`timezone = $${i}`);
    params.push(String(body.timezone).trim());
    i += 1;
  }
  if (body.shiftStart !== undefined) {
    sets.push(`shift_start = $${i}`);
    params.push(String(body.shiftStart).trim());
    i += 1;
  }
  if (body.shiftEnd !== undefined) {
    sets.push(`shift_end = $${i}`);
    params.push(String(body.shiftEnd).trim());
    i += 1;
  }
  if (body.oooFrom !== undefined) {
    sets.push(`ooo_from = $${i}`);
    params.push(body.oooFrom ? String(body.oooFrom) : null);
    i += 1;
  }
  if (body.oooTo !== undefined) {
    sets.push(`ooo_to = $${i}`);
    params.push(body.oooTo ? String(body.oooTo) : null);
    i += 1;
  }
  if (body.backupAgentId !== undefined) {
    sets.push(`backup_agent_id = $${i}`);
    params.push(String(body.backupAgentId).trim());
    i += 1;
  }

  if (sets.length === 0) {
    return { error: "No fields to update.", status: 400 };
  }

  await pool.query(`UPDATE crm_agents SET ${sets.join(", ")} WHERE id = $1`, params);

  if (body.oooTo !== undefined && body.oooTo) {
    const { getCrmLeaveAdmin } = await import("./crm/crmLeaveAdmin.js");
    const leaveCfg = await getCrmLeaveAdmin();
    if (leaveCfg.pauseGamificationStreaks) {
      const row = await pool.query(`SELECT username FROM crm_agents WHERE id = $1`, [id]);
      const username = row.rows[0]?.username;
      if (username) {
        const { pauseStreakForLeave } = await import("./crm/crmGamification.js");
        await pauseStreakForLeave(username, String(body.oooTo).slice(0, 10));
      }
    }
  }

  const config = await getCrmAutoAssignConfig();
  const row = await pool.query(`SELECT ${CRM_AGENT_COLUMNS_SQL} FROM crm_agents WHERE id = $1`, [
    id,
  ]);
  const loads = await countEffectiveLoadsForAgents([id], config);
  return { agent: mapAgentRowWithCapacity(row.rows[0], loads[id] ?? 0, config) };
}

function normalizeStringList(input) {
  if (Array.isArray(input)) {
    return input.map((x) => String(x ?? "").trim()).filter(Boolean);
  }
  if (typeof input === "string") {
    return input
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return [];
}

export async function patchCrmAutoAssignSettings(body = {}) {
  const patch = {};
  if (body.enabled !== undefined) patch.enabled = Boolean(body.enabled);
  if (body.strategy !== undefined) patch.strategy = String(body.strategy).trim();
  if (body.defaultMaxActiveLeads !== undefined) {
    const parsed = parseMaxActiveLeads(body.defaultMaxActiveLeads);
    if (parsed && typeof parsed === "object" && parsed.error) return parsed;
    patch.defaultMaxActiveLeads = parsed;
  }
  if (body.applyOn !== undefined) patch.applyOn = body.applyOn;
  if (body.fallbackWhenAllAtCapacity !== undefined) {
    patch.fallbackWhenAllAtCapacity = String(body.fallbackWhenAllAtCapacity).trim();
  }
  if (body.skipAgentsAtCapacity !== undefined) {
    patch.skipAgentsAtCapacity = Boolean(body.skipAgentsAtCapacity);
  }
  if (body.allowManualOverCapacity !== undefined) {
    patch.allowManualOverCapacity = Boolean(body.allowManualOverCapacity);
  }
  if (body.capacity !== undefined) patch.capacity = body.capacity;
  if (body.routing !== undefined) patch.routing = body.routing;
  if (body.availability !== undefined) patch.availability = body.availability;

  const result = await updateCrmAutoAssignConfig(patch);
  if (result.error) return result;
  return { autoAssign: normalizeCrmAutoAssignConfig(result.config) };
}

import { getPool } from "../db.js";
import { syncCrmAgentsFromAdminUsers, mapAgentRowWithCapacity } from "../crmAgents.js";
import { countEffectiveLoadsForAgents, resolveAgentMaxLeads } from "../crmAgentCapacity.js";
import { getCrmAutoAssignConfig } from "../crmAutoAssignConfig.js";
import { CRM_AGENT_COLUMNS_SQL, mapCrmAgentRow } from "../crmAgentRow.js";

const SELF_PATCH_KEYS = new Set([
  "shiftStart",
  "shiftEnd",
  "oooFrom",
  "oooTo",
  "backupAgentId",
]);

function agentPayload(row, config) {
  const agent = mapCrmAgentRow(row);
  const max = resolveAgentMaxLeads(agent, config);
  return {
    ...agent,
    effectiveShiftStart:
      agent.shiftStart || config.availability?.shiftStart || "09:00",
    effectiveShiftEnd: agent.shiftEnd || config.availability?.shiftEnd || "21:00",
    effectiveTimezone:
      agent.timezone || config.availability?.timezone || "Asia/Kolkata",
    maxActiveLeads: max,
  };
}

export async function getCrmMeAgent(adminUser) {
  const pool = getPool();
  const username = String(adminUser?.username ?? "").trim();
  if (!username) return { error: "Not signed in.", status: 401 };

  const config = await getCrmAutoAssignConfig();
  if (!pool) {
    return {
      agent: {
        id: username,
        displayName: adminUser.displayName || username,
        shiftStart: "",
        shiftEnd: "",
        effectiveShiftStart: config.availability?.shiftStart ?? "09:00",
        effectiveShiftEnd: config.availability?.shiftEnd ?? "21:00",
        effectiveTimezone: config.availability?.timezone ?? "Asia/Kolkata",
        oooFrom: null,
        oooTo: null,
        backupAgentId: "",
        activeLoad: 0,
        maxActiveLeads: config.defaultMaxActiveLeads ?? null,
        fileMode: true,
      },
      autoAssign: config,
    };
  }

  await syncCrmAgentsFromAdminUsers(pool);
  const result = await pool.query(`SELECT ${CRM_AGENT_COLUMNS_SQL} FROM crm_agents WHERE id = $1`, [
    username,
  ]);
  if (result.rows.length === 0) {
    return { error: "CRM agent profile not found for this user.", status: 404 };
  }

  const loads = await countEffectiveLoadsForAgents([username], config);
  const row = result.rows[0];
  const base = agentPayload(row, config);
  return {
    agent: {
      ...mapAgentRowWithCapacity(row, loads[username] ?? 0, config),
      ...base,
      activeLoad: loads[username] ?? 0,
    },
    autoAssign: config,
  };
}

export async function patchCrmMeAgent(adminUser, body = {}) {
  const pool = getPool();
  const username = String(adminUser?.username ?? "").trim();
  if (!username) return { error: "Not signed in.", status: 401 };
  if (!pool) return { error: "Agent settings require database.", status: 503 };

  const patch = {};
  for (const [key, value] of Object.entries(body ?? {})) {
    if (!SELF_PATCH_KEYS.has(key)) continue;
    patch[key] = value;
  }
  if (Object.keys(patch).length === 0) {
    return { error: "No allowed fields to update.", status: 400 };
  }

  const { patchCrmAgentSettings } = await import("../crmAgentSettings.js");
  const result = await patchCrmAgentSettings(username, patch);
  if (result.error) return result;
  return getCrmMeAgent(adminUser);
}
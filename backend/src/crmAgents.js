import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { hasAdminPermission } from "./adminPermissions.js";
import { assignNextAgentForSource } from "./crmAutoAssign.js";
import { countEffectiveLoadsForAgents, resolveAgentMaxLeads } from "./crmAgentCapacity.js";
import { getCrmAutoAssignConfig, getDefaultMaxActiveLeads } from "./crmAutoAssignConfig.js";
import { CRM_AGENT_COLUMNS_SQL, mapCrmAgentRow } from "./crmAgentRow.js";

const adminUsersFile = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "data",
  "admin-users.json",
);

function parseAgentPoolFromEnv() {
  const raw = String(process.env.CRM_AGENT_POOL ?? "").trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getDefaultTeamLeadId() {
  const fromEnv = String(process.env.CRM_DEFAULT_TEAM_LEAD ?? "").trim();
  if (fromEnv) return fromEnv;
  return "team-lead";
}

function loadFileAdminUsers() {
  if (!existsSync(adminUsersFile)) return [];
  try {
    return JSON.parse(readFileSync(adminUsersFile, "utf8"));
  } catch {
    return [];
  }
}

function adminUsersAsAgents() {
  return loadFileAdminUsers()
    .filter((u) => u.isActive !== false)
    .filter(
      (u) =>
        u.isSuperAdmin ||
        (Array.isArray(u.permissions) && u.permissions.includes("crm")),
    )
    .map((u, index) => ({
      id: String(u.username ?? u.id ?? "").trim(),
      displayName: String(u.displayName ?? u.display_name ?? u.username ?? "").trim(),
      isTeamLead: false,
      isActive: true,
      sortOrder: index,
    }))
    .filter((a) => a.id);
}

/** File-mode agent list for capacity-aware auto-assign. */
export function adminUsersAsAgentsForCapacity() {
  return adminUsersAsAgents();
}

export async function syncCrmAgentsFromAdminUsers(pool) {
  const defaultMax = await getDefaultMaxActiveLeads();
  const admins = await pool.query(
    `SELECT username, display_name, is_super_admin, permissions
     FROM admin_users WHERE is_active = true ORDER BY username ASC`,
  );
  let order = 0;
  for (const row of admins.rows) {
    const user = {
      isSuperAdmin: row.is_super_admin,
      permissions: row.permissions,
    };
    if (!hasAdminPermission(user, "crm")) continue;
    const id = String(row.username ?? "").trim();
    if (!id) continue;
    await pool.query(
      `INSERT INTO crm_agents (
         id, display_name, is_team_lead, is_active, sort_order,
         max_active_leads, auto_assign_enabled, weight
       )
       VALUES ($1, $2, false, true, $3, $4, true, 1)
       ON CONFLICT (id) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         is_active = true,
         sort_order = EXCLUDED.sort_order`,
      [id, String(row.display_name ?? id).trim(), order, defaultMax],
    );
    order += 1;
  }

  const teamLeadId = getDefaultTeamLeadId();
  await pool.query(
    `INSERT INTO crm_agents (id, display_name, is_team_lead, is_active, sort_order)
     VALUES ($1, 'Team lead', true, true, -1)
     ON CONFLICT (id) DO UPDATE SET is_team_lead = true, is_active = true`,
    [teamLeadId],
  );
}

/** @param {object} row @param {number} activeLoad @param {import('./crmAutoAssignConfig.js').CrmAutoAssignConfig} config */
export function mapAgentRowWithCapacity(row, activeLoad, config) {
  const base = mapCrmAgentRow(row);
  const max = resolveAgentMaxLeads(base, config);
  const atCapacity = max !== null && activeLoad >= max;
  return {
    ...base,
    activeLoad,
    maxActiveLeads: max,
    atCapacity,
  };
}

/** Agents for CRM assignment UI and auto-assign. */
export async function listCrmAgentsForAdmin() {
  const config = await getCrmAutoAssignConfig();
  const pool = getPool();
  if (pool) {
    await syncCrmAgentsFromAdminUsers(pool);
    const result = await pool.query(
      `SELECT ${CRM_AGENT_COLUMNS_SQL}
       FROM crm_agents
       WHERE is_active = true
       ORDER BY is_team_lead DESC, sort_order ASC, id ASC`,
    );
    if (result.rows.length > 0) {
      const loads = await countEffectiveLoadsForAgents(
        result.rows.map((r) => r.id),
        config,
      );
      return result.rows.map((row) => mapAgentRowWithCapacity(row, loads[row.id] ?? 0, config));
    }
  }

  const fromEnv = parseAgentPoolFromEnv();
  if (fromEnv.length > 0) {
    const loads = await countEffectiveLoadsForAgents(fromEnv, config);
    return fromEnv.map((id, index) => {
      const row = {
        id,
        display_name: id,
        is_team_lead: id === getDefaultTeamLeadId(),
        is_active: true,
        sort_order: index,
        max_active_leads: config.defaultMaxActiveLeads,
        auto_assign_enabled: true,
        weight: 1,
      };
      return mapAgentRowWithCapacity(row, loads[id] ?? 0, config);
    });
  }

  const agents = adminUsersAsAgents();
  const loads = await countEffectiveLoadsForAgents(
    agents.map((a) => a.id),
    config,
  );
  return agents.map((a, index) => {
    const row = {
      id: a.id,
      display_name: a.displayName,
      is_team_lead: false,
      is_active: true,
      sort_order: index,
      max_active_leads: config.defaultMaxActiveLeads,
      auto_assign_enabled: true,
      weight: 1,
    };
    return mapAgentRowWithCapacity(row, loads[a.id] ?? 0, config);
  });
}

/** Active agent ids eligible for legacy callers (not team lead). */
export async function listActiveAgentIds() {
  const agents = await listCrmAgentsForAdmin();
  return agents.filter((a) => !a.isTeamLead && a.isActive).map((a) => a.id);
}

/** Pick next assignee for NEW_INGESTED (capacity-aware; configurable). */
export async function assignNextAgentRoundRobin(source = "inquiry_ingest") {
  return assignNextAgentForSource(source);
}

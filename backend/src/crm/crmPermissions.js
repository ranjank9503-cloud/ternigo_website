import { hasAdminPermission } from "../adminPermissions.js";
import { getPool } from "../db.js";

export const CRM_ROLES = ["admin", "team_lead", "lqe", "travel_expert"];

/** PRD §2 subset — expand in Phase 1+. */
export const CRM_CAPABILITIES = {
  view_crm: CRM_ROLES,
  manage_team_travellers: ["admin", "team_lead"],
  qualify_leads: ["admin", "team_lead", "lqe"],
  crm_settings: ["admin", "team_lead"],
  manage_deals: ["admin", "team_lead", "travel_expert"],
};

export async function getCrmProfileForAdminUser(adminUser) {
  if (!adminUser) return null;
  if (adminUser.kind === "env" || adminUser.isSuperAdmin) {
    return {
      crmRole: "admin",
      teamId: "00000000-0000-4000-8000-000000000001",
      employmentType: "full_time",
    };
  }

  const pool = getPool();
  if (!pool) {
    return {
      crmRole: "travel_expert",
      teamId: null,
      employmentType: "full_time",
    };
  }

  const username = adminUser.username;
  const result = await pool.query(
    `SELECT crm_role, team_id, employment_type FROM admin_users WHERE LOWER(username) = LOWER($1)`,
    [username],
  );
  const row = result.rows[0];
  if (!row) {
    return { crmRole: "travel_expert", teamId: null, employmentType: "full_time" };
  }
  const role = String(row.crm_role ?? "travel_expert");
  return {
    crmRole: CRM_ROLES.includes(role) ? role : "travel_expert",
    teamId: row.team_id ? String(row.team_id) : null,
    employmentType: String(row.employment_type ?? "full_time"),
  };
}

export async function teamMemberUsernames(teamId) {
  if (!teamId) return [];
  const pool = getPool();
  if (!pool) return [];
  const result = await pool.query(
    `SELECT username FROM admin_users WHERE team_id = $1::uuid AND is_active = true`,
    [teamId],
  );
  return result.rows.map((r) => String(r.username));
}

export function crmRoleHasCapability(crmRole, capability) {
  const allowed = CRM_CAPABILITIES[capability];
  if (!allowed) return false;
  return allowed.includes(crmRole);
}

export async function assertCrmAccess(adminUser, res) {
  if (!hasAdminPermission(adminUser, "crm")) {
    res.status(403).json({ error: "CRM access required." });
    return false;
  }
  return true;
}

export async function assertCrmCapability(adminUser, capability, res) {
  if (!(await assertCrmAccess(adminUser, res))) return false;
  const profile = await getCrmProfileForAdminUser(adminUser);
  const role = profile?.crmRole ?? "travel_expert";
  if (!crmRoleHasCapability(role, capability)) {
    res.status(403).json({ error: "You do not have permission for this CRM action." });
    return false;
  }
  return true;
}

export function defaultCrmRoleForAdminCreate({ isSuperAdmin, rolePreset, crmRole }) {
  if (crmRole && CRM_ROLES.includes(crmRole)) return crmRole;
  if (isSuperAdmin) return "admin";
  const preset = String(rolePreset ?? "").trim();
  if (preset === "lqe") return "lqe";
  if (preset === "team_lead") return "team_lead";
  return "travel_expert";
}
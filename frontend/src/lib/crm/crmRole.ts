import type { AdminSessionProfile, CrmRole } from "@/lib/adminPermissions";

export type { CrmRole };

const CRM_ROLE_LABELS: Record<CrmRole, string> = {
  admin: "Admin",
  team_lead: "Team Lead",
  lqe: "Lead Qualification Expert",
  travel_expert: "Travel Expert",
};

export function crmRoleLabel(role: CrmRole): string {
  return CRM_ROLE_LABELS[role];
}

/**
 * Until `crm_role` is stored on admin users, infer:
 * - super admin / users permission → admin shell
 * - everyone else with CRM access → travel expert shell
 *
 * Override in dev: `localStorage.setItem('ternigo_crm_role', 'lqe'|'team_lead'|...)`
 */
export function resolveCrmRole(profile: AdminSessionProfile): CrmRole {
  if (typeof window !== "undefined") {
    const raw = window.localStorage.getItem("ternigo_crm_role");
    if (raw === "admin" || raw === "team_lead" || raw === "lqe" || raw === "travel_expert") {
      return raw;
    }
  }

  if (profile.crmRole) return profile.crmRole;

  if (profile.isSuperAdmin || profile.permissions.includes("users")) {
    return "admin";
  }

  return "travel_expert";
}
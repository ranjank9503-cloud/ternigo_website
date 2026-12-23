import {
  assertCrmAccess,
  assertCrmCapability,
  crmRoleHasCapability,
  getCrmProfileForAdminUser,
} from "./crmPermissions.js";

/** @typedef {'view_crm' | 'manage_team_travellers' | 'qualify_leads' | 'crm_settings' | 'manage_deals'} CrmCap */

/**
 * Extra capability beyond base CRM access for this request (or null).
 */
export function extraCapabilityForCrmRequest(method, path, query = {}) {
  const p = String(path ?? "").split("?")[0];
  const m = String(method ?? "GET").toUpperCase();
  const scope = String(query.scope ?? "").trim();

  if (p.includes("/v1/pipeline") && m === "PATCH") return "__pipeline_admin__";

  if (
    (p.includes("/v1/settings/") || p.includes("/v1/travellers/rescore")) &&
    m !== "GET"
  ) {
    return "crm_settings";
  }

  if (p.includes("/v1/automations") && m !== "GET") return "crm_settings";
  if (p.includes("/v1/automation-runs") && m === "GET") return "crm_settings";
  if (p.includes("/v1/message-templates") && m !== "GET") return "crm_settings";
  if (p.includes("/v1/automation-pauses") && m !== "GET") return "crm_settings";
  if (p.includes("/v1/integrations/") && m === "GET") return "crm_settings";
  if (p.includes("/v1/settings/gamification") && m !== "GET") return "crm_settings";
  if (p.includes("/v1/rewards/redemptions") && m !== "GET") return "crm_settings";
  if (p.includes("/v1/partners/roster") && m !== "GET") return "manage_deals";
  if (p.includes("/v1/settings/incentive-plans") && m !== "GET") return "crm_settings";
  if (p.includes("/v1/reports/") && scope === "team") return "manage_team_travellers";

  if (p.includes("/handoff/suggest") && m === "GET") return "qualify_leads";
  if (/\/handoff$/i.test(p) && m === "POST") return "qualify_leads";

  if (p.includes("/merge") && m === "POST") return "manage_team_travellers";

  const travellersList =
    p.endsWith("/v1/travellers") || p.endsWith("/crm/v1/travellers");
  if ((p.endsWith("/v1/my-day") || p.endsWith("/crm/v1/my-day") || travellersList) && scope === "team") {
    return "manage_team_travellers";
  }

  if (p.startsWith("/crm/settings/") && (m === "PATCH" || m === "POST")) {
    return "crm_settings";
  }

  const dealWrite =
    p.startsWith("/crm/deals") &&
    (m === "POST" || m === "PATCH" || m === "PUT" || m === "DELETE");
  if (dealWrite) return "manage_deals";

  if (p.startsWith("/crm/trip-operations") && m !== "GET") return "manage_deals";

  return null;
}

export function isLqeBlockedCrmPath(path, method) {
  const p = String(path ?? "");
  const m = String(method ?? "GET").toUpperCase();
  if (p.startsWith("/crm/deals") || p.startsWith("/deals")) return true;
  if (p.startsWith("/crm/trip-operations") || p.startsWith("/trip-operations")) return true;
  if (p.startsWith("/crm/ops-") || p.startsWith("/ops-")) return true;
  if (p.includes("/proposals") || p.includes("/payments")) return true;
  if (p.includes("/itinerary-options")) return true;
  return false;
}


/** Express middleware — mount at `/crm` under admin router. */
export async function crmRouteAccessMiddleware(req, res, next) {
  if (!(await assertCrmAccess(req.adminUser, res))) return;

  const profile = await getCrmProfileForAdminUser(req.adminUser);
  const role = profile?.crmRole ?? "travel_expert";
  const crmPath = `${req.baseUrl || ""}${req.path || ""}`;

  if (role === "lqe" && isLqeBlockedCrmPath(crmPath, req.method)) {
    res.status(403).json({
      error: "Lead qualification experts use Traveller leads only (no deals or quotes).",
    });
    return;
  }

  const extra = extraCapabilityForCrmRequest(req.method, crmPath, req.query);
  if (extra === "__pipeline_admin__") {
    if (role !== "admin" && !req.adminUser?.isSuperAdmin) {
      res.status(403).json({ error: "Only admins can edit pipeline stages." });
      return;
    }
  } else if (extra && !crmRoleHasCapability(role, extra)) {
    res.status(403).json({ error: "You do not have permission for this CRM action." });
    return;
  }

  req.crmProfile = profile;
  next();
}

export async function requireCrmCapability(adminUser, capability, res) {
  return assertCrmCapability(adminUser, capability, res);
}
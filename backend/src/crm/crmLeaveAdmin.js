import { getPool } from "../db.js";
import { getSiteConfig, setSiteConfig } from "../siteConfig.js";
import { mapCrmAgentRow } from "../crmAgentRow.js";

export const SITE_KEY = "crm_leave_admin";

export const DEFAULT_CRM_LEAVE_ADMIN = {
  minNoticeDays: 3,
  requireHandoffPreview: true,
  pauseGamificationStreaks: true,
  onCallFallback: "team_lead",
  autoApproveHalfDay: false,
};

function mergeLeave(raw) {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_CRM_LEAVE_ADMIN };
  }
  return { ...DEFAULT_CRM_LEAVE_ADMIN, ...raw };
}

export async function getCrmLeaveAdmin() {
  const stored = await getSiteConfig(SITE_KEY);
  return mergeLeave(stored);
}

export async function setCrmLeaveAdmin(patch) {
  const current = await getCrmLeaveAdmin();
  const leave = mergeLeave({ ...current, ...patch });
  const ok = await setSiteConfig(SITE_KEY, leave);
  if (!ok) return { error: "Database not configured.", status: 503 };
  return { leave };
}

/** AU6 roster: agents with OOO windows overlapping the next N days. */
export async function listCrmLeaveRoster({ horizonDays = 21 } = {}) {
  const pool = getPool();
  if (!pool) return { entries: [], horizonDays };
  const days = Math.min(Math.max(Number(horizonDays) || 21, 7), 60);
  const result = await pool.query(
    `SELECT id, display_name, ooo_from, ooo_to, backup_agent_id
     FROM crm_agents
     WHERE is_active = true
       AND ooo_from IS NOT NULL
       AND ooo_to IS NOT NULL
       AND ooo_to::date >= CURRENT_DATE
       AND ooo_from::date <= CURRENT_DATE + $1::int
     ORDER BY ooo_from ASC, display_name ASC`,
    [days],
  );
  const entries = result.rows.map((row) => {
    const mapped = mapCrmAgentRow(row);
    return {
      agentId: mapped.id,
      displayName: mapped.displayName,
      oooFrom: mapped.oooFrom ? String(mapped.oooFrom).slice(0, 10) : null,
      oooTo: mapped.oooTo ? String(mapped.oooTo).slice(0, 10) : null,
      backupAgentId: mapped.backupAgentId || null,
    };
  });
  return { horizonDays: days, entries };
}
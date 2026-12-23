function parseJsonArray(value) {
  if (Array.isArray(value)) return value.map((x) => String(x).trim()).filter(Boolean);
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map((x) => String(x).trim()).filter(Boolean);
    } catch {
      return [];
    }
  }
  return [];
}

/** @param {object} row */
export function mapCrmAgentRow(row) {
  return {
    id: row.id,
    displayName: String(row.display_name ?? row.displayName ?? row.id).trim() || row.id,
    isTeamLead: Boolean(row.is_team_lead ?? row.isTeamLead),
    isActive: Boolean(row.is_active ?? row.isActive ?? true),
    sortOrder: Number(row.sort_order ?? row.sortOrder ?? 0),
    maxActiveLeads: row.max_active_leads ?? row.maxActiveLeads ?? undefined,
    autoAssignEnabled: row.auto_assign_enabled ?? row.autoAssignEnabled ?? true,
    weight: Number(row.weight ?? 1),
    assignmentPoolId: String(row.assignment_pool_id ?? row.assignmentPoolId ?? "default").trim() || "default",
    allowedDestinations: parseJsonArray(row.allowed_destinations ?? row.allowedDestinations),
    excludedDestinations: parseJsonArray(row.excluded_destinations ?? row.excludedDestinations),
    allowedLeadTiers: parseJsonArray(row.allowed_lead_tiers ?? row.allowedLeadTiers),
    agentLevel: String(row.agent_level ?? row.agentLevel ?? "any").trim() || "any",
    locale: String(row.locale ?? "").trim(),
    timezone: String(row.timezone ?? "").trim(),
    shiftStart: String(row.shift_start ?? row.shiftStart ?? "").trim(),
    shiftEnd: String(row.shift_end ?? row.shiftEnd ?? "").trim(),
    oooFrom: row.ooo_from ?? row.oooFrom ?? null,
    oooTo: row.ooo_to ?? row.oooTo ?? null,
    backupAgentId: String(row.backup_agent_id ?? row.backupAgentId ?? "").trim(),
  };
}

export const CRM_AGENT_COLUMNS_SQL = `
  id, display_name, is_team_lead, is_active, sort_order,
  max_active_leads, auto_assign_enabled, weight,
  assignment_pool_id, allowed_destinations, excluded_destinations, allowed_lead_tiers,
  agent_level, locale, timezone, shift_start, shift_end, ooo_from, ooo_to, backup_agent_id
`;

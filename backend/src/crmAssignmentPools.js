import { getPool } from "./db.js";

const DEFAULT_POOLS = [
  { id: "default", label: "Default", strategy: null, allowedLeadTiers: [], minAgentLevel: "any", allowedDestinations: [], sortOrder: 0 },
  { id: "senior-hot", label: "Senior / Hot VIP", strategy: "least_load", allowedLeadTiers: ["HOT_VIP"], minAgentLevel: "senior", allowedDestinations: [], sortOrder: 1 },
  { id: "junior-nurture", label: "Junior / nurture", strategy: "round_robin", allowedLeadTiers: ["WARM", "COLD_NURTURE"], minAgentLevel: "junior", allowedDestinations: [], sortOrder: 2 },
];

export async function ensureDefaultAssignmentPools(pool) {
  for (const p of DEFAULT_POOLS) {
    await pool.query(
      `INSERT INTO crm_assignment_pools (
         id, label, strategy, allowed_lead_tiers, min_agent_level, allowed_destinations, is_active, sort_order
       )
       VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, true, $7)
       ON CONFLICT (id) DO NOTHING`,
      [
        p.id,
        p.label,
        p.strategy,
        JSON.stringify(p.allowedLeadTiers),
        p.minAgentLevel,
        JSON.stringify(p.allowedDestinations),
        p.sortOrder,
      ],
    );
  }
}

function mapPoolRow(row) {
  return {
    id: row.id,
    label: row.label ?? row.id,
    strategy: row.strategy || null,
    allowedLeadTiers: parseJsonArray(row.allowed_lead_tiers),
    minAgentLevel: row.min_agent_level ?? "any",
    allowedDestinations: parseJsonArray(row.allowed_destinations),
    isActive: row.is_active !== false,
    sortOrder: Number(row.sort_order ?? 0),
  };
}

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

export async function listAssignmentPools() {
  const pool = getPool();
  if (!pool) return DEFAULT_POOLS.map((p) => ({ ...p, isActive: true }));
  await ensureDefaultAssignmentPools(pool);
  const result = await pool.query(
    `SELECT id, label, strategy, allowed_lead_tiers, min_agent_level, allowed_destinations, is_active, sort_order
     FROM crm_assignment_pools
     WHERE is_active = true
     ORDER BY sort_order ASC, id ASC`,
  );
  return result.rows.map(mapPoolRow);
}

export async function getAssignmentPoolById(poolId) {
  const id = String(poolId ?? "default").trim() || "default";
  const pool = getPool();
  if (!pool) {
    return DEFAULT_POOLS.find((p) => p.id === id) ?? DEFAULT_POOLS[0];
  }
  await ensureDefaultAssignmentPools(pool);
  const result = await pool.query(
    `SELECT id, label, strategy, allowed_lead_tiers, min_agent_level, allowed_destinations, is_active, sort_order
     FROM crm_assignment_pools WHERE id = $1`,
    [id],
  );
  if (!result.rows[0]) return null;
  return mapPoolRow(result.rows[0]);
}

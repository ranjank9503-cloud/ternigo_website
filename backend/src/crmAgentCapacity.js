import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { getCrmAutoAssignConfig } from "./crmAutoAssignConfig.js";
import { TERMINAL_DEAL_STATUSES } from "./dealStateMachine.js";

const CLOSED_STATUSES = ["CLOSED_WON", "CLOSED_LOST"];

const dealsFile = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "deals.json");

function loadFileDeals() {
  if (!existsSync(dealsFile)) return [];
  try {
    return JSON.parse(readFileSync(dealsFile, "utf8"));
  } catch {
    return [];
  }
}

function dealCountsTowardCapacity(deal, config) {
  const status = String(deal.status ?? "");
  if (TERMINAL_DEAL_STATUSES.has(status) || CLOSED_STATUSES.includes(status)) return false;
  const cap = config.capacity ?? {};
  if (cap.countMode === "active_pipeline") {
    const allowed = cap.activePipelineStatuses ?? [];
    return allowed.includes(status);
  }
  return true;
}

function weightForDeal(deal, config) {
  const cap = config.capacity ?? {};
  const status = String(deal.status ?? "");
  const statusWeights = cap.statusWeights ?? {};
  const tierWeights = cap.leadTierWeights ?? {};
  const statusW = Number(statusWeights[status]);
  const tier = String(deal.lead_tier ?? deal.leadTier ?? "");
  const tierW = Number(tierWeights[tier]);
  const wStatus = Number.isFinite(statusW) && statusW > 0 ? statusW : 1;
  const wTier = Number.isFinite(tierW) && tierW > 0 ? tierW : 1;
  return wStatus * wTier;
}

function sumEffectiveLoad(deals, agentId, config, excludeDealId) {
  let sum = 0;
  for (const deal of deals) {
    if (String(deal.assigned_to ?? deal.assignedTo ?? "").trim() !== agentId) continue;
    if (excludeDealId && String(deal.id) === excludeDealId) continue;
    if (!dealCountsTowardCapacity(deal, config)) continue;
    sum += weightForDeal(deal, config);
  }
  return sum;
}

export function resolveIncomingLeadWeight(config, leadTier) {
  const tier = String(leadTier ?? "").trim();
  const tierWeights = config.capacity?.leadTierWeights ?? {};
  const w = Number(tierWeights[tier]);
  return Number.isFinite(w) && w > 0 ? w : 1;
}

/**
 * @param {import('./crmAutoAssignConfig.js').CrmAutoAssignConfig} config
 * @param {string} leadTier
 */
export function effectiveMaxForIncoming(config, max, leadTier) {
  if (max === null) return null;
  const headroom = Number(config.capacity?.reservedHeadroom ?? 0);
  if (headroom <= 0) return max;
  const minTier = String(config.capacity?.reservedMinLeadTier ?? "HOT_VIP").trim();
  const tier = String(leadTier ?? "").trim();
  if (tier === minTier) return max;
  return Math.max(1, max - headroom);
}

/**
 * @param {string} agentId
 * @param {import('./crmAutoAssignConfig.js').CrmAutoAssignConfig} config
 * @param {{ excludeDealId?: string }} [opts]
 */
export async function countActiveDealsForAgent(agentId, opts = {}) {
  const loads = await countEffectiveLoadsForAgents([agentId], configFromOpts(opts), opts);
  return loads[agentId] ?? 0;
}

function configFromOpts(opts) {
  return opts.config ?? DEFAULT_FALLBACK_CONFIG;
}

const DEFAULT_FALLBACK_CONFIG = {
  capacity: { countMode: "all_non_closed" },
};

/** @param {string[]} agentIds @param {import('./crmAutoAssignConfig.js').CrmAutoAssignConfig} [config] @param {{ excludeDealId?: string }} [opts] */
export async function countEffectiveLoadsForAgents(agentIds, config, opts = {}) {
  const cfg = config ?? (await getCrmAutoAssignConfig());
  const ids = [...new Set(agentIds.map((x) => String(x ?? "").trim()).filter(Boolean))];
  const map = Object.fromEntries(ids.map((id) => [id, 0]));
  if (ids.length === 0) return map;

  const excludeDealId = String(opts.excludeDealId ?? "").trim() || null;
  const pool = getPool();

  if (!pool) {
    const deals = loadFileDeals();
    for (const id of ids) {
      map[id] = sumEffectiveLoad(deals, id, cfg, excludeDealId);
    }
    return map;
  }

  const cap = cfg.capacity ?? {};
  let statusFilter = CLOSED_STATUSES;
  let extraWhere = "";
  if (cap.countMode === "active_pipeline") {
    const allowed = cap.activePipelineStatuses ?? [];
    if (allowed.length > 0) {
      extraWhere = ` AND status = ANY($3::text[])`;
    }
  }

  const params = [ids, CLOSED_STATUSES];
  if (extraWhere) params.push(cap.activePipelineStatuses);

  const result = await pool.query(
    `SELECT id, assigned_to, status, lead_tier
     FROM deals
     WHERE assigned_to = ANY($1::text[])
       AND status <> ALL($2::text[])${extraWhere}`,
    params,
  );

  const byAgent = Object.fromEntries(ids.map((id) => [id, []]));
  for (const row of result.rows) {
    if (excludeDealId && String(row.id) === excludeDealId) continue;
    const assignee = String(row.assigned_to);
    if (byAgent[assignee]) byAgent[assignee].push(row);
  }

  for (const id of ids) {
    let sum = 0;
    for (const row of byAgent[id] ?? []) {
      if (!dealCountsTowardCapacity(row, cfg)) continue;
      sum += weightForDeal(row, cfg);
    }
    map[id] = sum;
  }
  return map;
}

/** Batch counts (unweighted deal count) — legacy UI display. */
export async function countActiveDealsForAgents(agentIds, config) {
  const cfg = config ?? (await getCrmAutoAssignConfig());
  return countEffectiveLoadsForAgents(agentIds, {
    ...cfg,
    capacity: { ...cfg.capacity, statusWeights: {}, leadTierWeights: {} },
  });
}

/** @param {string[]} agentIds @param {import('./crmAutoAssignConfig.js').CrmAutoAssignConfig} config */
export async function countIngestsInPeriodForAgents(agentIds, config) {
  const period = String(config.capacity?.ingestCapPeriod ?? "none");
  const max = config.capacity?.ingestCapMax;
  const map = Object.fromEntries(agentIds.map((id) => [id, 0]));
  if (period === "none" || max == null) return map;

  const ms = period === "week" ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const since = new Date(Date.now() - ms).toISOString();

  const pool = getPool();
  if (!pool) {
    for (const deal of loadFileDeals()) {
      const assignee = String(deal.assignedTo ?? "").trim();
      if (!assignee || map[assignee] === undefined) continue;
      const ingested = String(deal.ingestedAt ?? deal.createdAt ?? "");
      if (ingested && ingested >= since) map[assignee] += 1;
    }
    return map;
  }

  const result = await pool.query(
    `SELECT assigned_to AS id, COUNT(*)::int AS n
     FROM deals
     WHERE assigned_to = ANY($1::text[])
       AND ingested_at >= $2::timestamptz
     GROUP BY assigned_to`,
    [agentIds, since],
  );
  for (const row of result.rows) {
    map[String(row.id)] = Number(row.n ?? 0);
  }
  return map;
}

export function resolveAgentMaxLeads(agent, config) {
  if (agent?.maxActiveLeads === null) return null;
  if (agent?.maxActiveLeads !== undefined && agent.maxActiveLeads !== "") {
    const n = Number(agent.maxActiveLeads);
    if (Number.isFinite(n) && n > 0) return Math.round(n);
  }
  const cfg = config ?? DEFAULT_MAX_FALLBACK;
  if (cfg?.defaultMaxActiveLeads === null) return null;
  return cfg?.defaultMaxActiveLeads ?? 25;
}

const DEFAULT_MAX_FALLBACK = { defaultMaxActiveLeads: 25 };

export function isOverCapacityForIncoming(load, max, config, leadTier, incomingWeight) {
  if (max === null) return false;
  const effectiveMax = effectiveMaxForIncoming(config, max, leadTier);
  const projected = load + (incomingWeight ?? resolveIncomingLeadWeight(config, leadTier));
  return projected >= effectiveMax;
}

export async function isAgentAtOrOverCapacity(agentId, maxLeads, opts = {}) {
  if (maxLeads === null) return false;
  const config = opts.config ?? (await getCrmAutoAssignConfig());
  const load = await countActiveDealsForAgent(agentId, { ...opts, config });
  return load >= maxLeads;
}

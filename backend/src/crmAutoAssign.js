import { getPool } from "./db.js";
import {
  getDefaultTeamLeadId,
  adminUsersAsAgentsForCapacity,
  syncCrmAgentsFromAdminUsers,
} from "./crmAgents.js";
import {
  countEffectiveLoadsForAgents,
  countIngestsInPeriodForAgents,
  isOverCapacityForIncoming,
  resolveAgentMaxLeads,
  resolveIncomingLeadWeight,
} from "./crmAgentCapacity.js";
import { getCrmAutoAssignConfig } from "./crmAutoAssignConfig.js";
import { CRM_AGENT_COLUMNS_SQL, mapCrmAgentRow } from "./crmAgentRow.js";
import { getAssignmentPoolById } from "./crmAssignmentPools.js";
import {
  agentMatchesDestinationScope,
  agentMatchesLeadTier,
  agentMatchesLocale,
  agentMatchesPool,
  resolvePoolIdForContext,
  resolveStrategyForAssignment,
} from "./crmAgentRouting.js";
import {
  isAfterHoursOrWeekend,
  isAgentAvailableForAutoAssign,
  resolveAfterHoursFallback,
} from "./crmAgentAvailability.js";

/**
 * @typedef {object} AssignPickResult
 * @property {string} agentId
 * @property {string} reason
 * @property {Record<string, unknown>} metadata
 */

/**
 * @param {{ source?: string, packageSlug?: string, destinationLabel?: string, leadTier?: string, locale?: string }} [context]
 * @returns {Promise<AssignPickResult>}
 */
export async function pickAssigneeForNewDeal(context = {}) {
  const source = String(context.source ?? "inquiry_ingest").trim();
  const config = await getCrmAutoAssignConfig();

  if (!config.enabled || !config.applyOn.includes(source)) {
    return { agentId: "", reason: "auto_disabled", metadata: { source } };
  }

  if (config.availability?.enabled && isAfterHoursOrWeekend(config)) {
    const fallback = resolveAfterHoursAction(config);
    return {
      agentId: fallback,
      reason: "after_hours",
      metadata: { source, availability: config.availability },
    };
  }

  const assignCtx = {
    source,
    packageSlug: context.packageSlug,
    destinationLabel: context.destinationLabel,
    leadTier: context.leadTier,
    locale: context.locale,
  };
  const incomingWeight = resolveIncomingLeadWeight(config, assignCtx.leadTier);

  const poolId = resolvePoolIdForContext(config, assignCtx);
  const assignmentPool =
    (await getAssignmentPoolById(poolId)) ?? {
      id: poolId,
      allowedLeadTiers: [],
      minAgentLevel: "any",
    };
  const strategy = resolveStrategyForAssignment(config, source, assignmentPool);

  const dbPool = getPool();
  const agentRows = dbPool ? await loadAgentRowsFromDb(dbPool) : await loadAgentRowsFileMode();

  const loads = await countEffectiveLoadsForAgents(
    agentRows.map((a) => a.id),
    config,
  );
  const ingestCounts = await countIngestsInPeriodForAgents(
    agentRows.map((a) => a.id),
    config,
  );
  const ingestCapMax = config.capacity?.ingestCapMax;

  const eligible = agentRows
    .filter((a) => a.isActive && !a.isTeamLead && a.autoAssignEnabled)
    .filter((a) => isAgentAvailableForAutoAssign(a, config))
    .filter((a) => agentMatchesPool(a, assignmentPool, assignCtx))
    .filter((a) => agentMatchesDestinationScope(a, assignCtx))
    .filter((a) => agentMatchesLeadTier(a, assignCtx))
    .filter((a) => agentMatchesLocale(a, assignCtx, config))
    .map((a) => {
      const max = resolveAgentMaxLeads(a, config);
      const load = loads[a.id] ?? 0;
      const ingestN = ingestCounts[a.id] ?? 0;
      const ingestBlocked =
        ingestCapMax != null && config.capacity?.ingestCapPeriod !== "none" && ingestN >= ingestCapMax;
      const atCapacity =
        config.skipAgentsAtCapacity &&
        (ingestBlocked ||
          isOverCapacityForIncoming(load, max, config, assignCtx.leadTier, incomingWeight));
      return { ...a, load, max, ingestN, atCapacity, incomingWeight };
    })
    .filter((a) => !config.skipAgentsAtCapacity || !a.atCapacity)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

  if (eligible.length === 0) {
    const fallback = resolveCapacityFallback(config);
    return {
      agentId: fallback,
      reason: "fallback_no_eligible",
      metadata: { source, poolId, fallback: config.fallbackWhenAllAtCapacity },
    };
  }

  if (strategy === "least_load") {
    const minLoad = Math.min(...eligible.map((a) => a.load));
    const tied = eligible.filter((a) => a.load === minLoad);
    const picked = tied[0];
    return {
      agentId: picked.id,
      reason: "auto:least_load",
      metadata: { source, poolId, strategy, agentLoad: picked.load, agentMax: picked.max },
    };
  }

  const roundRobinKey = poolId || "default";
  const pickedId = dbPool
    ? await pickRoundRobinFromPool(roundRobinKey, eligible.map((a) => a.id))
    : pickRoundRobinFileMode(eligible.map((a) => a.id));

  const picked = eligible.find((a) => a.id === pickedId) ?? eligible[0];
  return {
    agentId: picked.id,
    reason: strategy === "weighted_round_robin" ? "auto:weighted_round_robin" : "auto:round_robin",
    metadata: {
      source,
      poolId,
      strategy,
      agentLoad: picked.load,
      agentMax: picked.max,
      leadTier: assignCtx.leadTier,
    },
  };
}

function resolveAfterHoursAction(config) {
  const av = config.availability ?? {};
  const now = new Date();
  const isWeekend = isAfterHoursOrWeekend(config, now);
  const action = isWeekend ? av.weekendAction : av.outsideShiftAction;
  if (action === "unassigned" || action === "none") return "";
  return getDefaultTeamLeadId();
}

function resolveCapacityFallback(config) {
  if (config.fallbackWhenAllAtCapacity === "team_lead") {
    return getDefaultTeamLeadId();
  }
  return "";
}

async function loadAgentRowsFromDb(pool) {
  await syncCrmAgentsFromAdminUsers(pool);
  const result = await pool.query(
    `SELECT ${CRM_AGENT_COLUMNS_SQL}
     FROM crm_agents
     WHERE is_active = true
     ORDER BY sort_order ASC, id ASC`,
  );
  return result.rows.map(mapCrmAgentRow);
}

async function loadAgentRowsFileMode() {
  const config = await getCrmAutoAssignConfig();
  const defaultMax = config.defaultMaxActiveLeads;
  return adminUsersAsAgentsForCapacity().map((a) => ({
    ...a,
    maxActiveLeads: defaultMax,
    autoAssignEnabled: true,
    weight: 1,
    assignmentPoolId: "default",
    allowedDestinations: [],
    excludedDestinations: [],
    allowedLeadTiers: [],
    agentLevel: "any",
    locale: "",
    timezone: "",
    shiftStart: "",
    shiftEnd: "",
    oooFrom: null,
    oooTo: null,
    backupAgentId: "",
  }));
}

async function pickRoundRobinFromPool(stateId, eligibleIds) {
  if (eligibleIds.length === 0) return "";
  if (eligibleIds.length === 1) return eligibleIds[0];

  const pool = getPool();
  if (!pool) return pickRoundRobinFileMode(eligibleIds);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO crm_round_robin_state (id, last_index)
       VALUES ($1, 0)
       ON CONFLICT (id) DO NOTHING`,
      [stateId],
    );
    const state = await client.query(
      `SELECT last_index FROM crm_round_robin_state WHERE id = $1 FOR UPDATE`,
      [stateId],
    );
    const lastIndex = Number(state.rows[0]?.last_index ?? 0);
    const nextIndex = (lastIndex + 1) % eligibleIds.length;
    await client.query(`UPDATE crm_round_robin_state SET last_index = $1 WHERE id = $2`, [
      nextIndex,
      stateId,
    ]);
    await client.query("COMMIT");
    return eligibleIds[nextIndex];
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

function pickRoundRobinFileMode(eligibleIds) {
  if (eligibleIds.length === 0) return "";
  const idx = Math.floor(Math.random() * eligibleIds.length);
  return eligibleIds[idx];
}

/** Back-compat entry used by deals ingest. */
export async function assignNextAgentForSource(source = "inquiry_ingest", extraContext = {}) {
  const result = await pickAssigneeForNewDeal({ source, ...extraContext });
  return result.agentId;
}

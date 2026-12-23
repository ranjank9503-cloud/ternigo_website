import { getSiteConfig, setSiteConfig } from "./siteConfig.js";
import { DEAL_STATUSES, TERMINAL_DEAL_STATUSES } from "./dealStateMachine.js";

export const CRM_AUTO_ASSIGN_CONFIG_KEY = "crm_auto_assign";

/** @typedef {'round_robin' | 'least_load' | 'weighted_round_robin'} CrmAssignStrategy */

const APPLY_ON_ALLOWED = new Set(["inquiry_ingest", "manual_create"]);
const STRATEGIES = new Set(["round_robin", "least_load", "weighted_round_robin"]);
const FALLBACKS = new Set(["team_lead", "unassigned"]);
const COUNT_MODES = new Set(["all_non_closed", "active_pipeline"]);
const INGEST_PERIODS = new Set(["day", "week", "none"]);

const DEFAULT_ACTIVE_PIPELINE = DEAL_STATUSES.filter((s) => !TERMINAL_DEAL_STATUSES.has(s)).filter(
  (s) => s !== "ON_HOLD" && s !== "TRIP_DEFERRED",
);

export const DEFAULT_CRM_AUTO_ASSIGN_CONFIG = Object.freeze({
  enabled: true,
  strategy: "round_robin",
  defaultMaxActiveLeads: 25,
  applyOn: ["inquiry_ingest", "manual_create"],
  fallbackWhenAllAtCapacity: "team_lead",
  skipAgentsAtCapacity: true,
  allowManualOverCapacity: true,
  capacity: {
    countMode: "all_non_closed",
    activePipelineStatuses: DEFAULT_ACTIVE_PIPELINE,
    statusWeights: { ON_HOLD: 0.5, TRIP_DEFERRED: 0.5 },
    leadTierWeights: { HOT_VIP: 1.5, WARM: 1, COLD_NURTURE: 0.5 },
    reservedHeadroom: 0,
    reservedMinLeadTier: "HOT_VIP",
    ingestCapPeriod: "none",
    ingestCapMax: null,
  },
  routing: {
    defaultPoolId: "default",
    tierPoolMap: {},
    matchLocale: false,
    channelRules: {
      inquiry_ingest: { poolId: "default", strategy: null },
      manual_create: { poolId: "default", strategy: null },
    },
  },
  availability: {
    enabled: false,
    timezone: "Asia/Kolkata",
    shiftStart: "09:00",
    shiftEnd: "21:00",
    weekendDays: [0, 6],
    outsideShiftAction: "team_lead",
    weekendAction: "team_lead",
  },
});

function normalizeApplyOn(input) {
  if (!Array.isArray(input)) return [...DEFAULT_CRM_AUTO_ASSIGN_CONFIG.applyOn];
  const out = [];
  for (const raw of input) {
    const key = String(raw ?? "").trim();
    if (APPLY_ON_ALLOWED.has(key) && !out.includes(key)) out.push(key);
  }
  return out.length > 0 ? out : [...DEFAULT_CRM_AUTO_ASSIGN_CONFIG.applyOn];
}

function normalizeStringMap(input, fallback) {
  const base = input && typeof input === "object" ? input : {};
  const out = { ...fallback };
  for (const [k, v] of Object.entries(base)) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) out[k] = n;
  }
  return out;
}

function normalizeCapacity(raw) {
  const base = raw && typeof raw === "object" ? raw : {};
  const def = DEFAULT_CRM_AUTO_ASSIGN_CONFIG.capacity;
  const countMode = COUNT_MODES.has(base.countMode) ? base.countMode : def.countMode;
  let activePipelineStatuses = def.activePipelineStatuses;
  if (Array.isArray(base.activePipelineStatuses) && base.activePipelineStatuses.length > 0) {
    activePipelineStatuses = base.activePipelineStatuses.map((s) => String(s).trim()).filter(Boolean);
  }
  let ingestCapMax = def.ingestCapMax;
  if (base.ingestCapMax === null) ingestCapMax = null;
  else if (base.ingestCapMax !== undefined) {
    const n = Number(base.ingestCapMax);
    if (Number.isFinite(n) && n > 0) ingestCapMax = Math.round(n);
  }
  const ingestCapPeriod = INGEST_PERIODS.has(base.ingestCapPeriod)
    ? base.ingestCapPeriod
    : def.ingestCapPeriod;
  let reservedHeadroom = def.reservedHeadroom;
  if (base.reservedHeadroom !== undefined) {
    const n = Number(base.reservedHeadroom);
    reservedHeadroom = Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
  }
  return {
    countMode,
    activePipelineStatuses,
    statusWeights: normalizeStringMap(base.statusWeights, def.statusWeights),
    leadTierWeights: normalizeStringMap(base.leadTierWeights, def.leadTierWeights),
    reservedHeadroom,
    reservedMinLeadTier: String(base.reservedMinLeadTier ?? def.reservedMinLeadTier).trim() || def.reservedMinLeadTier,
    ingestCapPeriod,
    ingestCapMax,
  };
}

function normalizeRouting(raw) {
  const base = raw && typeof raw === "object" ? raw : {};
  const def = DEFAULT_CRM_AUTO_ASSIGN_CONFIG.routing;
  const tierPoolMapRaw =
    base.tierPoolMap && typeof base.tierPoolMap === "object"
      ? { ...def.tierPoolMap, ...base.tierPoolMap }
      : { ...def.tierPoolMap };
  const tierPoolMap = {};
  for (const [k, v] of Object.entries(tierPoolMapRaw)) {
    const id = String(v ?? "").trim();
    if (id) tierPoolMap[k] = id;
  }
  const channelRules = { ...def.channelRules };
  if (base.channelRules && typeof base.channelRules === "object") {
    for (const key of APPLY_ON_ALLOWED) {
      if (base.channelRules[key]) {
        const rawStrategy = base.channelRules[key].strategy;
        const strategy =
          rawStrategy === "" || rawStrategy === null || rawStrategy === undefined
            ? null
            : STRATEGIES.has(rawStrategy)
              ? rawStrategy
              : channelRules[key].strategy;
        channelRules[key] = {
          poolId: String(base.channelRules[key].poolId ?? channelRules[key].poolId),
          strategy,
        };
      }
    }
  }
  return {
    defaultPoolId: String(base.defaultPoolId ?? def.defaultPoolId).trim() || def.defaultPoolId,
    tierPoolMap,
    matchLocale: base.matchLocale === true,
    channelRules,
  };
}

function normalizeAvailability(raw) {
  const base = raw && typeof raw === "object" ? raw : {};
  const def = DEFAULT_CRM_AUTO_ASSIGN_CONFIG.availability;
  const weekendDays = Array.isArray(base.weekendDays)
    ? base.weekendDays.map(Number).filter((d) => d >= 0 && d <= 6)
    : def.weekendDays;
  return {
    enabled: base.enabled === true,
    timezone: String(base.timezone ?? def.timezone).trim() || def.timezone,
    shiftStart: String(base.shiftStart ?? def.shiftStart).trim() || def.shiftStart,
    shiftEnd: String(base.shiftEnd ?? def.shiftEnd).trim() || def.shiftEnd,
    weekendDays,
    outsideShiftAction: ["team_lead", "unassigned", "none"].includes(base.outsideShiftAction)
      ? base.outsideShiftAction
      : def.outsideShiftAction,
    weekendAction: ["team_lead", "unassigned", "none"].includes(base.weekendAction)
      ? base.weekendAction
      : def.weekendAction,
  };
}

/** @param {unknown} raw */
export function normalizeCrmAutoAssignConfig(raw) {
  const base = raw && typeof raw === "object" ? raw : {};
  const strategy = STRATEGIES.has(base.strategy) ? base.strategy : DEFAULT_CRM_AUTO_ASSIGN_CONFIG.strategy;
  const fallback = FALLBACKS.has(base.fallbackWhenAllAtCapacity)
    ? base.fallbackWhenAllAtCapacity
    : DEFAULT_CRM_AUTO_ASSIGN_CONFIG.fallbackWhenAllAtCapacity;

  let defaultMax = DEFAULT_CRM_AUTO_ASSIGN_CONFIG.defaultMaxActiveLeads;
  if (base.defaultMaxActiveLeads === null) {
    defaultMax = null;
  } else if (base.defaultMaxActiveLeads !== undefined) {
    const n = Number(base.defaultMaxActiveLeads);
    if (Number.isFinite(n) && n > 0) defaultMax = Math.round(n);
  }

  return {
    enabled: base.enabled !== false,
    strategy,
    defaultMaxActiveLeads: defaultMax,
    applyOn: normalizeApplyOn(base.applyOn),
    fallbackWhenAllAtCapacity: fallback,
    skipAgentsAtCapacity: base.skipAgentsAtCapacity !== false,
    allowManualOverCapacity: base.allowManualOverCapacity !== false,
    capacity: normalizeCapacity(base.capacity),
    routing: normalizeRouting(base.routing),
    availability: normalizeAvailability(base.availability),
  };
}

export async function getCrmAutoAssignConfig() {
  const stored = await getSiteConfig(CRM_AUTO_ASSIGN_CONFIG_KEY);
  return normalizeCrmAutoAssignConfig(stored);
}

export async function getDefaultMaxActiveLeads() {
  const config = await getCrmAutoAssignConfig();
  return config.defaultMaxActiveLeads;
}

/** @param {Partial<import('./crmAutoAssignConfig.js').CrmAutoAssignConfig>} patch */
export async function updateCrmAutoAssignConfig(patch) {
  const current = await getCrmAutoAssignConfig();
  const merged = normalizeCrmAutoAssignConfig({
    ...current,
    ...patch,
    capacity: { ...current.capacity, ...(patch.capacity ?? {}) },
    routing: {
      ...current.routing,
      ...(patch.routing ?? {}),
      channelRules: {
        ...current.routing.channelRules,
        ...(patch.routing?.channelRules ?? {}),
      },
      tierPoolMap: {
        ...current.routing.tierPoolMap,
        ...(patch.routing?.tierPoolMap ?? {}),
      },
    },
    availability: { ...current.availability, ...(patch.availability ?? {}) },
  });
  const ok = await setSiteConfig(CRM_AUTO_ASSIGN_CONFIG_KEY, merged);
  if (!ok) {
    return { error: "Database not configured.", status: 503 };
  }
  return { config: merged };
}

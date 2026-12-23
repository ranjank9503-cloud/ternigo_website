/**
 * @typedef {object} DealAssignContext
 * @property {string} [source]
 * @property {string} [packageSlug]
 * @property {string} [destinationLabel]
 * @property {string} [leadTier]
 * @property {string} [locale]
 * @property {string} [channel]
 * @property {number} [incomingWeight]
 */

function normalizeToken(s) {
  return String(s ?? "")
    .trim()
    .toLowerCase();
}

function destinationTokens(ctx) {
  const out = [];
  const slug = normalizeToken(ctx.packageSlug);
  const label = normalizeToken(ctx.destinationLabel);
  if (slug) out.push(slug);
  if (label) out.push(label);
  return out;
}

function matchesDestinationList(tokens, list) {
  if (!Array.isArray(list) || list.length === 0) return true;
  const normalized = list.map(normalizeToken).filter(Boolean);
  if (normalized.length === 0) return true;
  return tokens.some((t) => normalized.some((d) => t.includes(d) || d.includes(t)));
}

/**
 * @param {object} agent
 * @param {DealAssignContext} ctx
 */
export function agentMatchesDestinationScope(agent, ctx) {
  const tokens = destinationTokens(ctx);
  const allowed = agent.allowedDestinations ?? [];
  const excluded = agent.excludedDestinations ?? [];
  if (!matchesDestinationList(tokens, allowed)) return false;
  if (excluded.length === 0) return true;
  const excludedNorm = excluded.map(normalizeToken).filter(Boolean);
  return !tokens.some((t) => excludedNorm.some((d) => t.includes(d) || d.includes(t)));
}

/**
 * @param {object} agent
 * @param {DealAssignContext} ctx
 */
export function agentMatchesLeadTier(agent, ctx) {
  const tier = String(ctx.leadTier ?? "").trim();
  const allowed = agent.allowedLeadTiers ?? [];
  if (!Array.isArray(allowed) || allowed.length === 0) return true;
  if (!tier) return true;
  return allowed.includes(tier);
}

/**
 * @param {object} agent
 * @param {object} pool
 * @param {DealAssignContext} ctx
 */
export function agentMatchesPool(agent, pool, ctx) {
  if (!pool) return true;
  const poolId = String(pool.id ?? "default");
  const agentPool = String(agent.assignmentPoolId ?? "default").trim() || "default";
  if (agentPool !== poolId) return false;

  const tier = String(ctx?.leadTier ?? "").trim();
  const poolTiers = pool.allowedLeadTiers ?? [];
  if (poolTiers.length > 0 && tier && !poolTiers.includes(tier)) {
    return false;
  }

  const minLevel = String(pool.minAgentLevel ?? "any").trim() || "any";
  const agentLevel = String(agent.agentLevel ?? "any").trim() || "any";
  if (minLevel !== "any" && agentLevel !== "any" && agentLevel !== minLevel) {
    return false;
  }
  if (minLevel !== "any" && agentLevel === "any") {
    return false;
  }
  return true;
}

/**
 * @param {object} agent
 * @param {DealAssignContext} ctx
 * @param {import('./crmAutoAssignConfig.js').CrmAutoAssignConfig} config
 */
export function agentMatchesLocale(agent, ctx, config) {
  if (!config.routing?.matchLocale) return true;
  const need = String(ctx.locale ?? "").trim();
  if (!need) return true;
  const agentLocale = String(agent.locale ?? "").trim();
  if (!agentLocale) return true;
  return agentLocale.toLowerCase() === need.toLowerCase();
}

/**
 * Resolve pool id for channel + lead tier.
 * @param {import('./crmAutoAssignConfig.js').CrmAutoAssignConfig} config
 * @param {DealAssignContext} ctx
 */
export function resolvePoolIdForContext(config, ctx) {
  const source = String(ctx.source ?? "").trim();
  const tier = String(ctx.leadTier ?? "").trim();
  const tierMap = config.routing?.tierPoolMap ?? {};
  if (tier && tierMap[tier]) return String(tierMap[tier]);

  const channelRules = config.routing?.channelRules ?? {};
  const rule = channelRules[source];
  if (rule?.poolId) return String(rule.poolId);

  return String(config.routing?.defaultPoolId ?? "default");
}

/**
 * @param {import('./crmAutoAssignConfig.js').CrmAutoAssignConfig} config
 * @param {string} source
 * @param {object|null} pool
 */
export function resolveStrategyForAssignment(config, source, pool) {
  const channelRules = config.routing?.channelRules ?? {};
  const rule = channelRules[source];
  if (rule?.strategy) return rule.strategy;
  if (pool?.strategy) return pool.strategy;
  return config.strategy;
}

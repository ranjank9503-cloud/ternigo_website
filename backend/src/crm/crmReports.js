import { getPool } from "../db.js";
import { getCrmProfileForAdminUser, teamMemberUsernames } from "./crmPermissions.js";
import { syncTravellersFromDeals } from "./crmSyncFromDeals.js";
import { listTravellers, travellerIsOpen } from "./travellers.js";
import { listDeals } from "../deals.js";
import { countTasksDoneToday } from "./crmTasks.js";
import { getSiteConfig, setSiteConfig } from "../siteConfig.js";
import { buildMyDayPayload } from "./crmMyDay.js";
import { getLeadScoreWeights } from "./crmLeadScoreConfig.js";
import { getCrmAutoAssignConfig } from "../crmAutoAssignConfig.js";
import {
  countEffectiveLoadsForAgents,
  resolveAgentMaxLeads,
} from "../crmAgentCapacity.js";
import {
  getAssignmentRuleStatsToday,
  getTeamLeadDecisionQueue,
} from "./crmAssignAudit.js";

const STALE_MS = 5 * 60 * 1000;

function levelFromXp(xp) {
  return Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1);
}

async function slaStats(ownerIds) {
  const pool = getPool();
  if (!pool) {
    return { eligible: 0, onTime: 0, breached: 0, hitRatePct: null };
  }
  const params = [];
  let ownerFilter = "";
  if (ownerIds.length) {
    params.push(ownerIds);
    ownerFilter = ` AND owner_id = ANY($${params.length}::text[])`;
  }
  const result = await pool.query(
    `SELECT
       COUNT(*)::int AS eligible,
       COUNT(*) FILTER (WHERE first_contact_at IS NOT NULL AND sla_first_touch_breached_at IS NULL)::int AS on_time,
       COUNT(*) FILTER (WHERE sla_first_touch_breached_at IS NOT NULL)::int AS breached
     FROM travellers
     WHERE stage IN ('PRE_QUALIFIED', 'QUALIFIED')${ownerFilter}`,
    params,
  );
  const row = result.rows[0] ?? {};
  const eligible = row.eligible ?? 0;
  const onTime = row.on_time ?? 0;
  const breached = row.breached ?? 0;
  const decided = onTime + breached;
  const hitRatePct = decided > 0 ? Math.round((onTime / decided) * 1000) / 10 : null;
  return { eligible, onTime, breached, hitRatePct };
}

async function funnelFromActivities(days, ownerIds) {
  const pool = getPool();
  if (!pool) {
    return { stages: [], outcomes: [], days };
  }
  const params = [days];
  let ownerFilter = "";
  if (ownerIds.length) {
    params.push(ownerIds);
    ownerFilter = ` AND tr.owner_id = ANY($${params.length}::text[])`;
  }
  const stages = await pool.query(
    `SELECT tr.stage, tr.status, COUNT(*)::int AS n
     FROM travellers tr
     WHERE tr.created_at >= NOW() - ($1::int || ' days')::interval
     ${ownerFilter}
     GROUP BY tr.stage, tr.status
     ORDER BY n DESC`,
    params,
  );
  const outcomes = await pool.query(
    `SELECT a.outcome, COUNT(*)::int AS n
     FROM crm_activities a
     JOIN travellers tr ON tr.id = a.traveller_id
     WHERE a.created_at >= NOW() - ($1::int || ' days')::interval
     ${ownerFilter}
     GROUP BY a.outcome
     ORDER BY n DESC
     LIMIT 12`,
    params,
  );
  return {
    stages: stages.rows.map((r) => ({
      stage: r.stage,
      status: r.status,
      count: r.n,
    })),
    outcomes: outcomes.rows.map((r) => ({ outcome: r.outcome, count: r.n })),
    days,
  };
}

async function buildManagerKpis() {
  const pool = getPool();
  if (!pool) return null;

  const qual = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE stage = 'QUALIFIED')::int AS qualified,
       COUNT(*)::int AS total
     FROM travellers
     WHERE created_at >= NOW() - interval '30 days'`,
  );
  const qRow = qual.rows[0] ?? {};
  const qualifiedRatePct =
    qRow.total > 0 ? Math.round(((qRow.qualified ?? 0) / qRow.total) * 1000) / 10 : null;

  const wl = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE status = 'CLOSED_WON')::int AS won,
       COUNT(*) FILTER (WHERE status = 'CLOSED_LOST')::int AS lost
     FROM deals
     WHERE updated_at >= NOW() - interval '90 days'`,
  );
  const w = wl.rows[0] ?? {};
  const decided = (w.won ?? 0) + (w.lost ?? 0);
  const winRatePct = decided > 0 ? Math.round(((w.won ?? 0) / decided) * 1000) / 10 : null;

  const fr = await pool.query(
    `SELECT ROUND(AVG(EXTRACT(EPOCH FROM (first_contact_at - created_at)) / 60))::int AS mins
     FROM travellers
     WHERE first_contact_at IS NOT NULL
       AND created_at >= NOW() - interval '30 days'`,
  );
  const avgFirstResponseMin = fr.rows[0]?.mins ?? null;

  const fu = await pool.query(
    `SELECT
       COUNT(*) FILTER (
         WHERE next_follow_up_at IS NOT NULL AND next_follow_up_at >= NOW()
       )::int AS on_time,
       COUNT(*) FILTER (WHERE next_follow_up_at IS NOT NULL)::int AS scheduled
     FROM travellers
     WHERE stage IN ('PRE_QUALIFIED', 'QUALIFIED')`,
  );
  const fuRow = fu.rows[0] ?? {};
  const followUpsOnTimePct =
    fuRow.scheduled > 0
      ? Math.round(((fuRow.on_time ?? 0) / fuRow.scheduled) * 1000) / 10
      : null;

  const rev = await pool.query(
    `SELECT COUNT(DISTINCT j.id)::int AS journey_count,
            COALESCE(SUM(t.total_selling_paise), 0)::bigint AS paise
     FROM journeys j
     JOIN trip_operations t ON t.deal_id = j.legacy_deal_id
     WHERE j.created_at >= date_trunc('month', NOW() AT TIME ZONE 'Asia/Kolkata')`,
  );
  const revRow = rev.rows[0] ?? {};
  const revenueBookedInr = Math.round(Number(revRow.paise ?? 0) / 100);

  return {
    qualifiedRatePct,
    winRatePct,
    avgFirstResponseMin,
    followUpsOnTimePct,
    revenueBookedInr,
    revenueBookedLabel: formatInrLakhs(revenueBookedInr),
    revenueJourneyCount: revRow.journey_count ?? 0,
  };
}

function formatInrLakhs(inr) {
  if (!Number.isFinite(inr) || inr <= 0) return "—";
  if (inr >= 100_000) return `₹${(inr / 100_000).toFixed(1)}L`;
  return `₹${inr.toLocaleString("en-IN")}`;
}

async function buildTeSalesKpis(username, dealScope) {
  const pool = getPool();
  let newFromQualificationToday = 0;
  if (pool && username) {
    const r = await pool.query(
      `SELECT COUNT(*)::int AS n FROM travellers
       WHERE owner_id = $1 AND stage = 'QUALIFIED'
         AND updated_at >= date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata')`,
      [username],
    );
    newFromQualificationToday = r.rows[0]?.n ?? 0;
  }
  return {
    newFromQualificationToday,
    quotesToSend: dealScope.filter((d) => d.status === "QUOTE_IN_PROGRESS").length,
    awaitingReply: dealScope.filter((d) => d.status === "PROPOSAL_SENT").length,
    changesRequested: dealScope.filter((d) => d.status === "REVISION_REQUESTED").length,
  };
}

async function buildAdminOpsPanel() {
  const pool = getPool();
  if (!pool) return null;

  const weights = await getLeadScoreWeights();
  const threshold = Number(weights.qualifyThreshold ?? 50);

  const todayStats = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE created_at >= date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata'))::int AS new_today,
       COUNT(*) FILTER (
         WHERE created_at >= date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata')
           AND COALESCE(score, 0) < $1
       )::int AS below_threshold,
       COUNT(*) FILTER (
         WHERE created_at >= date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata')
           AND COALESCE(score, 0) >= $1
       )::int AS at_or_above,
       ROUND(AVG(COALESCE(score, 0)))::int AS avg_score
     FROM travellers`,
    [threshold],
  );
  const row = todayStats.rows[0] ?? {};

  const unassigned = await pool.query(
    `SELECT COUNT(*)::int AS n FROM travellers
     WHERE (owner_id IS NULL OR owner_id = '')
       AND stage IN ('PRE_QUALIFIED', 'QUALIFIED')
       AND status NOT IN ('Lost', 'Won')`,
  );

  const slaToday = await pool.query(
    `SELECT COUNT(*)::int AS n FROM travellers
     WHERE sla_first_touch_breached_at >= date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata')`,
  );

  const users = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE is_active = true AND crm_role IS NOT NULL)::int AS active,
       COUNT(*) FILTER (WHERE crm_role IS NOT NULL)::int AS total
     FROM admin_users`,
  );
  const userRow = users.rows[0] ?? {};

  const config = await getCrmAutoAssignConfig();
  const agents = await pool.query(
    `SELECT id, display_name, max_active_leads, auto_assign_enabled
     FROM crm_agents
     WHERE is_active = true
     ORDER BY sort_order, display_name`,
  );
  const assignable = agents.rows.filter((a) => a.auto_assign_enabled);
  const loads = await countEffectiveLoadsForAgents(
    assignable.map((a) => a.id),
    config,
  );

  const capacity = await Promise.all(
    assignable.map(async (a) => {
      const roleRow = await pool.query(
        `SELECT crm_role FROM admin_users WHERE username = $1 LIMIT 1`,
        [a.id],
      );
      const max = resolveAgentMaxLeads(a, config);
      const load = Math.round((loads[a.id] ?? 0) * 10) / 10;
      return {
        agentId: a.id,
        displayName: a.display_name || a.id,
        crmRole: roleRow.rows[0]?.crm_role ?? "",
        load,
        max,
        atCapacity: max != null && load >= max,
      };
    }),
  );

  const i6 = await getSiteConfig("crm_i6_capacity_forecast");
  const assignmentRules = await getAssignmentRuleStatsToday();

  const managerKpis = await buildManagerKpis();

  return {
    qualifyThreshold: threshold,
    managerKpis,
    newLeadsToday: row.new_today ?? 0,
    routedBelowThreshold: row.below_threshold ?? 0,
    routedAtOrAbove: row.at_or_above ?? 0,
    avgLeadScore: row.avg_score ?? null,
    unassignedOpen: unassigned.rows[0]?.n ?? 0,
    slaBreachesToday: slaToday.rows[0]?.n ?? 0,
    activeCrmUsers: userRow.active ?? 0,
    totalCrmUsers: userRow.total ?? 0,
    capacity: capacity.slice(0, 12),
    capacityCapturedAt: i6?.capturedAt ?? null,
    atCapacityCount: capacity.filter((c) => c.atCapacity).length,
    assignmentRules,
  };
}

async function teamAgentRows(teamId) {
  const pool = getPool();
  if (!pool || !teamId) return [];
  const result = await pool.query(
    `SELECT u.username, u.display_name,
            COALESCE(x.total_xp, 0)::int AS xp,
            COALESCE(x.level, 1)::int AS level
     FROM admin_users u
     LEFT JOIN crm_xp_totals x ON x.username = u.username
     WHERE u.team_id = $1 AND u.is_active = true
     ORDER BY u.display_name, u.username`,
    [teamId],
  );
  const members = await teamMemberUsernames(teamId);
  const travellers = await listTravellers({ ownerIds: members });
  const openByOwner = {};
  for (const t of travellers.filter(travellerIsOpen)) {
    openByOwner[t.ownerId] = (openByOwner[t.ownerId] ?? 0) + 1;
  }
  const taskCounts = await countTasksDoneToday(members);
  return result.rows.map((r) => ({
    username: r.username,
    displayName: r.display_name || r.username,
    openLeads: openByOwner[r.username] ?? 0,
    xp: r.xp,
    level: r.level || levelFromXp(r.xp),
    tasksDoneToday: taskCounts.done,
  }));
}

export async function buildReportsDashboard(adminUser, { scope = "me", variant } = {}) {
  const pool = getPool();
  if (!pool) {
    return { error: "CRM v1 requires Postgres (DATABASE_URL).", status: 503 };
  }

  await syncTravellersFromDeals();
  const profile = await getCrmProfileForAdminUser(adminUser);
  const role = profile?.crmRole ?? "travel_expert";
  const effectiveVariant =
    variant ||
    (role === "admin" ? "admin" : role === "team_lead" ? "team_lead" : role === "lqe" ? "lqe" : "travel_expert");

  const myDayScope =
    effectiveVariant === "admin" || effectiveVariant === "team_lead" ? "team" : "me";
  const myDay = await buildMyDayPayload(adminUser, { scope: myDayScope });
  if (myDay.error) return myDay;

  const username = adminUser.username;
  let ownerIds = [username];
  if (myDayScope === "team" && profile?.teamId) {
    const team = await teamMemberUsernames(profile.teamId);
    ownerIds = team.length ? team : ownerIds;
  }

  const deals = await listDeals();
  const dealScope =
    effectiveVariant === "admin"
      ? deals
      : effectiveVariant === "team_lead"
        ? deals.filter((d) => ownerIds.includes(d.assignedTo))
        : deals.filter((d) => d.assignedTo === username);

  const won = dealScope.filter((d) => d.status === "CLOSED_WON").length;
  const lost = dealScope.filter((d) => d.status === "CLOSED_LOST").length;
  const openDeals = dealScope.length - won - lost;
  const quoteActive = dealScope.filter((d) =>
    ["QUOTE_IN_PROGRESS", "PROPOSAL_SENT", "REVISION_REQUESTED"].includes(d.status),
  ).length;

  const teSales =
    effectiveVariant === "travel_expert"
      ? await buildTeSalesKpis(username, dealScope)
      : undefined;

  const computedAt = new Date().toISOString();
  const funnel = await funnelFromActivities(30, effectiveVariant === "admin" ? [] : ownerIds);
  const sla = await slaStats(effectiveVariant === "admin" ? [] : ownerIds);

  let team = [];
  if (effectiveVariant === "admin" || effectiveVariant === "team_lead") {
    team = await teamAgentRows(profile?.teamId);
  }

  const adminOps =
    effectiveVariant === "admin" ? await buildAdminOpsPanel() : undefined;

  let teamLeadOps;
  if (effectiveVariant === "team_lead") {
    teamLeadOps = await getTeamLeadDecisionQueue(ownerIds, dealScope);
  }

  let managerKpis;
  if (effectiveVariant === "admin") {
    managerKpis = await buildManagerKpis();
  }

  const payload = {
    variant: effectiveVariant,
    computedAt,
    staleAfterMs: STALE_MS,
    managerKpis,
    kpis: {
      overdue: myDay.counts?.overdue ?? 0,
      dueToday: myDay.counts?.dueToday ?? 0,
      openDeals,
      won,
      lost,
      quoteActive,
      bookingsNeedYou: myDay.bookingsNeedYou?.length ?? 0,
      slaHitRatePct: sla.hitRatePct,
      slaBreached: sla.breached,
      teSales,
    },
    funnel,
    team,
    lqe: myDay.lqe,
    tasksToday: myDay.counts,
    adminOps,
    teamLeadOps,
  };

  await setSiteConfig("crm_reports_snapshot", {
    computedAt,
    variant: effectiveVariant,
    kpis: payload.kpis,
  });

  return payload;
}

export async function getReportsSnapshot() {
  return getSiteConfig("crm_reports_snapshot");
}
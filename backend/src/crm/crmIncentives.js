import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";

function mapPlan(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    planType: row.plan_type,
    config: row.config ?? {},
    createdAt: row.created_at?.toISOString?.() ?? row.created_at,
    updatedAt: row.updated_at?.toISOString?.() ?? row.updated_at,
  };
}

export async function listIncentivePlans() {
  const pool = getPool();
  if (!pool) return [];
  const result = await pool.query(
    `SELECT * FROM crm_incentive_plans ORDER BY status = 'live' DESC, name ASC`,
  );
  return result.rows.map(mapPlan);
}

export async function getIncentivePlan(planId) {
  const pool = getPool();
  if (!pool) return null;
  const result = await pool.query(`SELECT * FROM crm_incentive_plans WHERE id = $1`, [planId]);
  return mapPlan(result.rows[0]);
}

export async function upsertIncentivePlan(planId, body, actorId = "") {
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };
  const id = planId || randomUUID();
  const name = String(body.name ?? "Untitled plan").trim();
  let status = String(body.status ?? "draft").trim();
  const planType = String(body.planType ?? body.plan_type ?? "threshold_rate").trim();
  const config = body.config && typeof body.config === "object" ? body.config : {};

  const existing = await getIncentivePlan(id);
  if (status === "live" && existing?.status !== "live") {
    const pending = await pool.query(
      `SELECT id FROM crm_incentive_plan_approvals
       WHERE plan_id = $1 AND status = 'pending' LIMIT 1`,
      [id],
    );
    if (!pending.rows.length) {
      return {
        error: "Four-eyes required: propose this plan for approval before setting live.",
        status: 400,
        needsApproval: true,
      };
    }
  }

  await pool.query(
    `INSERT INTO crm_incentive_plans (id, name, status, plan_type, config, updated_at)
     VALUES ($1, $2, $3, $4, $5::jsonb, NOW())
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name,
       status = EXCLUDED.status,
       plan_type = EXCLUDED.plan_type,
       config = EXCLUDED.config,
       updated_at = NOW()`,
    [id, name, status, planType, JSON.stringify(config)],
  );

  return { plan: await getIncentivePlan(id), actorId };
}

export async function recordIncentiveAccrual({
  username,
  journeyId = null,
  dealId = null,
  planId = null,
  amountInr,
  marginInr = 0,
  status = "pending",
  note = "",
}) {
  const pool = getPool();
  if (!pool) return null;
  const id = randomUUID();
  await pool.query(
    `INSERT INTO crm_incentive_accruals (
       id, username, journey_id, deal_id, plan_id, amount_inr, margin_inr, status, note
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      id,
      username,
      journeyId,
      dealId,
      planId,
      amountInr,
      marginInr,
      status,
      String(note).slice(0, 500),
    ],
  );
  return id;
}

/**
 * MVP engine: margin above threshold × rate%; optional pay-after-travel status.
 */
export function computeIncentiveFromMargin(marginInr, config, { leadSource = "inbound" } = {}) {
  const thresholdPct = Number(config.marginThresholdPct ?? 8);
  const defaultRate = Number(config.ratePct ?? 5);
  const sourceRates = config.leadSourceRates ?? {};
  const ratePct = Number(sourceRates[leadSource] ?? defaultRate);
  const margin = Number(marginInr) || 0;
  if (margin <= 0) return { amountInr: 0, ratePct, thresholdPct };
  const thresholdAmount = (margin * thresholdPct) / 100;
  const eligible = Math.max(0, margin - thresholdAmount);
  const amountInr = Math.round((eligible * ratePct) / 100);
  return { amountInr, ratePct, thresholdPct, eligibleMargin: eligible };
}

export async function getIncentiveAdminSummary() {
  const pool = getPool();
  if (!pool) {
    return {
      forecastInr: 0,
      earnedInr: 0,
      waitingTravelInr: 0,
      marginPctOfRevenue: null,
      planCount: 0,
    };
  }
  const plans = await listIncentivePlans();
  const sums = await pool.query(
    `SELECT
       COALESCE(SUM(amount_inr) FILTER (WHERE status IN ('earned','paid')), 0)::numeric AS earned,
       COALESCE(SUM(amount_inr) FILTER (WHERE status = 'waiting_travel'), 0)::numeric AS waiting,
       COALESCE(SUM(amount_inr), 0)::numeric AS forecast
     FROM crm_incentive_accruals
     WHERE created_at >= date_trunc('month', NOW() AT TIME ZONE 'Asia/Kolkata')`,
  );
  const row = sums.rows[0] ?? {};
  return {
    forecastInr: Number(row.forecast ?? 0),
    earnedInr: Number(row.earned ?? 0),
    waitingTravelInr: Number(row.waiting ?? 0),
    marginPctOfRevenue: null,
    planCount: plans.length,
    plans,
  };
}

export async function getMyIncentiveSummary(username) {
  const pool = getPool();
  if (!pool) {
    return {
      username,
      earnedMonthInr: 0,
      waitingTravelInr: 0,
      pendingInr: 0,
      accruals: [],
    };
  }
  const result = await pool.query(
    `SELECT * FROM crm_incentive_accruals
     WHERE username = $1
     ORDER BY created_at DESC
     LIMIT 40`,
    [username],
  );
  const accruals = result.rows.map((r) => ({
    id: r.id,
    amountInr: Number(r.amount_inr),
    marginInr: Number(r.margin_inr),
    status: r.status,
    journeyId: r.journey_id,
    dealId: r.deal_id,
    note: r.note,
    createdAt: r.created_at?.toISOString?.() ?? r.created_at,
  }));
  const earnedMonthInr = accruals
    .filter((a) => a.status === "earned" || a.status === "paid")
    .reduce((s, a) => s + a.amountInr, 0);
  const waitingTravelInr = accruals
    .filter((a) => a.status === "waiting_travel")
    .reduce((s, a) => s + a.amountInr, 0);
  const pendingInr = accruals
    .filter((a) => a.status === "pending")
    .reduce((s, a) => s + a.amountInr, 0);
  return {
    username,
    earnedMonthInr,
    waitingTravelInr,
    pendingInr,
    accruals,
  };
}

export async function proposeIncentivePlanLive(planId, config, proposedBy) {
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };
  const plan = await getIncentivePlan(planId);
  if (!plan) return { error: "Plan not found.", status: 404 };
  const id = randomUUID();
  await pool.query(
    `INSERT INTO crm_incentive_plan_approvals (id, plan_id, status, proposed_by, proposed_config)
     VALUES ($1,$2,'pending',$3,$4::jsonb)`,
    [id, planId, proposedBy, JSON.stringify(config ?? plan.config ?? {})],
  );
  return { approvalId: id, status: "pending" };
}

export async function approveIncentivePlan(approvalId, approverId) {
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };
  const row = await pool.query(`SELECT * FROM crm_incentive_plan_approvals WHERE id = $1`, [
    approvalId,
  ]);
  const approval = row.rows[0];
  if (!approval) return { error: "Approval not found.", status: 404 };
  if (approval.status !== "pending") {
    return { error: "Approval already decided.", status: 400 };
  }
  if (String(approval.proposed_by).toLowerCase() === String(approverId).toLowerCase()) {
    return { error: "Four-eyes: a different admin must approve.", status: 403 };
  }
  await pool.query(
    `UPDATE crm_incentive_plan_approvals SET status = 'approved', approved_by = $2, decided_at = NOW()
     WHERE id = $1`,
    [approvalId, approverId],
  );
  await pool.query(
    `UPDATE crm_incentive_plans SET status = 'live', config = $2::jsonb, updated_at = NOW() WHERE id = $1`,
    [approval.plan_id, JSON.stringify(approval.proposed_config ?? {})],
  );
  return { plan: await getIncentivePlan(approval.plan_id) };
}

export async function exportPayrollCsv({ month } = {}) {
  const pool = getPool();
  if (!pool) return "";
  const ref = month ? new Date(`${month}-01T00:00:00Z`) : new Date();
  const start = new Date(ref.getFullYear(), ref.getMonth(), 1);
  const end = new Date(ref.getFullYear(), ref.getMonth() + 1, 1);
  const result = await pool.query(
    `SELECT username, status, SUM(amount_inr)::numeric AS total
     FROM crm_incentive_accruals
     WHERE created_at >= $1 AND created_at < $2
     GROUP BY username, status
     ORDER BY username, status`,
    [start, end],
  );
  const lines = ["username,status,amount_inr"];
  for (const r of result.rows) {
    lines.push(`${r.username},${r.status},${Number(r.total)}`);
  }
  return lines.join("\n");
}

const DEFAULT_PLAN_ID = "00000000-0000-4000-8000-000000000010";

/** Accrue TE incentive when a deal is won (MVP margin from latest accepted proposal). */
export async function accrueIncentiveForWonDeal(dealId) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const dup = await pool.query(
    `SELECT id FROM crm_incentive_accruals WHERE deal_id = $1 LIMIT 1`,
    [dealId],
  );
  if (dup.rows.length) return { skipped: true, reason: "duplicate" };

  const { getDealById } = await import("../deals.js");
  const deal = await getDealById(dealId);
  if (!deal || deal.status !== "CLOSED_WON") return { skipped: true };

  const assignee = String(deal.assignedTo ?? "").trim();
  if (!assignee) return { skipped: true, reason: "no_assignee" };

  const { getDealDetail } = await import("../deals.js");
  const detail = await getDealDetail(dealId);
  const accepted = (detail?.proposals ?? []).find((p) => p.status === "accepted");
  const sell = Number(accepted?.totalSellInr ?? accepted?.totalAmountInr ?? 0);
  const cost = Number(accepted?.totalCostInr ?? 0);
  let marginInr = sell - cost;
  if (marginInr <= 0 && accepted?.marginPercent != null && sell > 0) {
    marginInr = Math.round((sell * Number(accepted.marginPercent)) / 100);
  }

  const plan = (await getIncentivePlan(DEFAULT_PLAN_ID)) ?? { config: {} };
  const { amountInr } = computeIncentiveFromMargin(marginInr, plan.config ?? {});
  if (amountInr <= 0) return { skipped: true, reason: "zero_amount" };

  const payAfterTravel = Boolean(plan.config?.payAfterTravel);
  const { getJourneyByLegacyDealId } = await import("./journeys.js");
  const journey = await getJourneyByLegacyDealId(dealId);

  await recordIncentiveAccrual({
    username: assignee,
    journeyId: journey?.id ?? null,
    dealId,
    planId: plan.id ?? DEFAULT_PLAN_ID,
    amountInr,
    marginInr,
    status: payAfterTravel ? "waiting_travel" : "earned",
    note: `Won deal ${dealId}`,
  });
  return { ok: true, amountInr, username: assignee };
}
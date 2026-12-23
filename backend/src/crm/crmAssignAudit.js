import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";

export function formatAssignRuleLabel(reason, metadata = {}) {
  const r = String(reason ?? "").trim();
  const meta = metadata && typeof metadata === "object" ? metadata : {};
  const poolId = String(meta.poolId ?? "").trim();
  const poolSuffix =
    poolId && poolId !== "default" ? ` · ${poolId.replace(/_/g, " ")}` : "";

  if (r === "auto:round_robin") return `Round robin${poolSuffix}`;
  if (r === "auto:weighted_round_robin") return `Weighted round robin${poolSuffix}`;
  if (r === "auto:least_load") return "Least load";
  if (r === "fallback_no_eligible") {
    const fb = String(meta.fallback ?? "team_lead").replace(/_/g, " ");
    return `Fallback · ${fb}`;
  }
  if (r === "after_hours") return "After hours · team lead queue";
  if (r === "auto_disabled") return "Auto-assign off";
  if (r.startsWith("manual_qualify")) return "Manual qualify → TE";
  if (r === "lqe_handoff" || meta.source === "lqe_handoff") return "LQE handoff · destination pool";
  if (r === "b6_timeout_reassign" || meta.source === "b6_reassign") return "B6 · handoff timeout reassign";
  if (r.startsWith("auto:")) return r.replace("auto:", "Auto · ").replace(/_/g, " ");
  return r || "Assigned";
}

export function formatAssignLatencyMs(ms) {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  if (ms < 3600_000) return `${(ms / 60_000).toFixed(1)} min`;
  return `${(ms / 3600_000).toFixed(1)} h`;
}

/**
 * @param {{
 *   dealId?: string | null;
 *   travellerId?: string | null;
 *   agentId?: string;
 *   reason?: string;
 *   metadata?: Record<string, unknown>;
 *   destinationLabel?: string;
 *   leadTier?: string;
 *   score?: number | null;
 *   source?: string;
 *   assignLatencyMs?: number | null;
 * }} entry
 */
export async function recordCrmAssignEvent(entry) {
  const pool = getPool();
  if (!pool) return { skipped: true };

  const reason = String(entry.reason ?? "").trim();
  const metadata = entry.metadata ?? {};
  const ruleLabel = formatAssignRuleLabel(reason, metadata);
  const id = randomUUID();
  const latency =
    entry.assignLatencyMs != null && Number.isFinite(Number(entry.assignLatencyMs))
      ? Math.max(0, Math.round(Number(entry.assignLatencyMs)))
      : null;

  await pool.query(
    `INSERT INTO crm_assign_events (
      id, deal_id, traveller_id, agent_id, source, reason, rule_label,
      destination_label, lead_tier, score, assign_latency_ms, metadata
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)`,
    [
      id,
      entry.dealId ?? null,
      entry.travellerId ?? null,
      String(entry.agentId ?? "").trim(),
      String(entry.source ?? metadata.source ?? "").trim(),
      reason,
      ruleLabel,
      String(entry.destinationLabel ?? "").trim(),
      String(entry.leadTier ?? "").trim(),
      entry.score != null && Number.isFinite(Number(entry.score)) ? Math.round(Number(entry.score)) : null,
      latency,
      JSON.stringify(metadata ?? {}),
    ],
  );
  return { ok: true, id, ruleLabel };
}

/** Assignment rule rows for R1 admin dashboard (IST today). */
export async function getAssignmentRuleStatsToday() {
  const pool = getPool();
  if (!pool) return [];

  const rows = await pool.query(
    `SELECT
       rule_label,
       COUNT(*)::int AS matched,
       COUNT(*) FILTER (WHERE agent_id = '' OR agent_id IS NULL)::int AS unassigned,
       ROUND(AVG(assign_latency_ms) FILTER (WHERE assign_latency_ms IS NOT NULL))::int AS avg_latency_ms
     FROM crm_assign_events
     WHERE created_at >= date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata')
     GROUP BY rule_label
     ORDER BY matched DESC`,
  );

  return rows.rows.map((r) => ({
    ruleLabel: r.rule_label,
    matched: r.matched ?? 0,
    avgAssignLabel:
      r.avg_latency_ms != null ? formatAssignLatencyMs(r.avg_latency_ms) : "instant",
    waiting: r.unassigned ?? 0,
  }));
}

function inrFromPaise(paise) {
  const n = Number(paise ?? 0);
  if (!Number.isFinite(n) || n <= 0) return "";
  return `₹${Math.round(n / 100).toLocaleString("en-IN")}`;
}

export async function getTeamLeadDecisionQueue(teamUsernames = [], dealScope = []) {
  const pool = getPool();
  if (!pool) return { items: [], kpis: {} };

  const owners = teamUsernames.filter(Boolean);
  const ownerSet = new Set(owners);

  const { listPendingQuoteApprovals } = await import("../dealProposals.js");
  const approvals = (await listPendingQuoteApprovals()).filter((a) =>
    owners.length ? ownerSet.has(String(a.assignedTo ?? "")) : true,
  );

  const { countPendingRewardRedemptions } = await import("./crmGamification.js");
  const rewardsPending = await countPendingRewardRedemptions();

  const unassigned = await pool.query(
    `SELECT COUNT(*)::int AS n FROM travellers
     WHERE (owner_id IS NULL OR owner_id = '')
       AND stage IN ('PRE_QUALIFIED', 'QUALIFIED')
       AND status NOT IN ('Lost', 'Won')`,
  );

  const items = [];
  if ((unassigned.rows[0]?.n ?? 0) > 0) {
    items.push({
      kind: "unassigned",
      title: `${unassigned.rows[0].n} open lead(s) without owner`,
      detail: "Assign or fix auto-assign rules",
      href: "/admin/crm/leads",
    });
  }

  const bankParams = [];
  let bankOwnerSql = "";
  if (owners.length) {
    bankParams.push(owners);
    bankOwnerSql = ` AND d.assigned_to = ANY($${bankParams.length}::text[])`;
  }
  const bankRows = await pool.query(
    `SELECT i.id, i.amount_paise, i.updated_at, t.id AS trip_op_id, j.id AS journey_id,
            d.contact_name, d.destination_label, d.assigned_to
     FROM ops_installments i
     JOIN trip_operations t ON t.id = i.trip_operation_id
     JOIN deals d ON d.id = t.deal_id
     LEFT JOIN journeys j ON j.legacy_deal_id = t.deal_id
     WHERE i.status = 'awaiting_verification'${bankOwnerSql}
     ORDER BY i.updated_at ASC
     LIMIT 8`,
    bankParams,
  );
  for (const row of bankRows.rows) {
    const href = row.journey_id
      ? `/admin/crm/journeys/${row.journey_id}`
      : `/admin/crm/operations/${row.trip_op_id}`;
    items.push({
      kind: "verify",
      title: `Bank transfer ${inrFromPaise(row.amount_paise) || "payment"}`,
      detail: `${row.contact_name || "Traveller"} · ${row.destination_label || "deposit"}`,
      href,
    });
  }

  const recoveryParams = [];
  let recoveryOwnerSql = "";
  if (owners.length) {
    recoveryParams.push(owners);
    recoveryOwnerSql = ` AND j.owner_id = ANY($${recoveryParams.length}::text[])`;
  }
  const detractors = await pool.query(
    `SELECT f.nps, f.summary, j.id AS journey_id, j.journey_number, j.owner_id, tr.name
     FROM crm_journey_feedback f
     JOIN journeys j ON j.id = f.journey_id
     LEFT JOIN travellers tr ON tr.id = j.traveller_id
     WHERE f.nps IS NOT NULL AND f.nps <= 6
       AND f.captured_at >= NOW() - interval '45 days'${recoveryOwnerSql}
     ORDER BY f.captured_at DESC
     LIMIT 5`,
    recoveryParams,
  );
  for (const row of detractors.rows) {
    items.push({
      kind: "recovery",
      title: `NPS ${row.nps} · needs recovery`,
      detail: row.summary?.slice(0, 80) || row.name || row.journey_number,
      href: `/admin/crm/journeys/${row.journey_id}/post-trip`,
    });
  }

  for (const a of approvals.slice(0, 5)) {
    items.push({
      kind: "approval",
      title: `Quote approval · ${a.quoteNumber || a.dealNumber || "margin/discount"}`,
      detail: a.contactName || a.destinationLabel || "",
      href: "/admin/crm/approvals",
    });
  }

  if (rewardsPending > 0) {
    items.push({
      kind: "reward",
      title: `${rewardsPending} reward redemption${rewardsPending === 1 ? "" : "s"} to fulfil`,
      detail: "G5 rewards store · ops ships voucher within 48h",
      href: "/admin/crm/settings/gamification",
    });
  }

  const MS_DAY = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const quoteLateStatuses = new Set([
    "DISCOVERY_PENDING",
    "QUALIFICATION_PENDING",
    "QUOTE_IN_PROGRESS",
  ]);
  const quoteLate24h = dealScope.filter((d) => {
    if (!quoteLateStatuses.has(String(d.status ?? ""))) return false;
    if (d.status === "PROPOSAL_SENT" || d.status === "REVISION_REQUESTED") return false;
    const ts = d.ingestedAt || d.updatedAt || d.createdAt;
    if (!ts) return false;
    return now - new Date(ts).getTime() > MS_DAY;
  }).length;

  const overdueFollowUps = dealScope.filter((d) => {
    if (!d.nextFollowUpAt) return false;
    return new Date(d.nextFollowUpAt).getTime() < now;
  }).length;

  return {
    items,
    quoteApprovalsPending: approvals.length,
    kpis: {
      quoteLate24h,
      overdueFollowUps,
      bankVerifyPending: bankRows.rows.length,
      recoveryQueue: detractors.rows.length,
      rewardsPending,
    },
  };
}
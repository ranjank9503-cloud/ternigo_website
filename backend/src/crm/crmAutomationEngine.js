import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";
import { CRM_AUTOMATION_CATALOGUE } from "./crmAutomationCatalog.js";
import { CATALOGUE_OVERRIDES } from "./crmAutomationCatalog77.js";
import { createCrmTask } from "./crmTasks.js";
import {
  isB7RunWindow,
  runFiveNoAnswerB3,
  runNoNextStepB7,
} from "./crmAutomations.js";
import { isAutomationPaused } from "./crmAutomationPauses.js";
import {
  runA1IntakeAck,
  runA2AssignNotify,
  runA3DuplicateFlag,
  runA4AfterHours,
} from "./crmAutomationIntake.js";
import {
  runA7OnHoldNurture,
  runA8StaleLeadNudge,
  runB1QualificationReminder,
  runB2HandoffPending,
  runB4FollowUpOverdue,
  runB5OnHoldWakeUp,
  runD7BalanceReminders,
} from "./crmAutomationScheduledExtras.js";
import {
  runE1PortalDocumentUploaded,
  runE2DocumentVerified,
  runE3DocumentChase,
  runE4DocumentRejected,
  runE5VisaDeadlineChase,
  runE6ReadyToTravelAudit,
  runE7TravelKitReady,
  runE8CoTravellerDocsChase,
  runE9FlightScheduleAlert,
  runE10DestinationRulesChanged,
} from "./crmAutomationJourney.js";
import {
  runD1DepositAtAcceptance,
  runD2PaymentReceived,
  runD4BankTransferVerify,
  runD5InstallmentOverdue,
  runD6DepositUnpaidReminder,
  runD8TcsPanChase,
  runD9RefundInitiated,
  runD9RefundQueueSweep,
  runD10PaymentPlanAmended,
} from "./crmAutomationPayments.js";
import { runD3ReceiptSent } from "./crmPaymentReceipts.js";
import {
  runF1PreDepartureBriefing,
  runF2DepartureDayChecklist,
  runF3DailyCheckInChase,
  runF4ReturnPrepBriefing,
  runF5ReturnDayTouchpoint,
  runF6MissedCheckInStreak,
  runF7SafetyIssueChase,
  runF8PartnerVoucherChase,
} from "./crmAutomationTravel.js";
import { runTravellerSlaBreaches, runTravellerSlaWarnings } from "./crmTravellerSla.js";
import {
  runG1PostTripFeedback,
  runG2AutoCompleteJourneys,
  runG3ReferralNudge,
  runG4GamificationAudit,
  runG5KudosDigest,
  runG6IncentiveAccrualReview,
  runG7PreTravelIncentiveReminder,
  runG8SeasonMissionKickoff,
  runH1ChangeAmendmentFollowUp,
  runH2CancellationTierReminder,
  runH3DateChangeSla,
  runH4TripIssueSla,
  runH5RefundFollowUp,
  runH6PartnerClawbackWatch,
  runH7InsuranceRiderReminder,
  runH8ForceMajeureAlert,
  runI1ReportsSnapshot,
  runI2SlaDigest,
  runI3LeaderboardSnapshot,
  runI4JourneyLifecycleSync,
  runI5IncentiveTravelComplete,
  runI6CapacityForecast,
  runI7DataQualitySweep,
  runI8WebhookHealth,
} from "./crmAutomationOps.js";
import {
  runC1QuoteDueReminder,
  runC2QuoteDueEscalation,
  runC3SentQuoteNoResponse,
  runC4QuoteApprovalRouting,
  runC5QuoteExpiringSoon,
  runC6QuoteNotViewedNudge,
  runC7HotQuoteAlert,
  runC8QuoteExpired,
  runC9QuoteAcceptedFollowUp,
  runC10ChangeRequestSla,
} from "./crmAutomationQuotes.js";

/** @type {Record<string, (now: Date, ctx?: object) => Promise<Record<string, unknown>>>} */
const HANDLERS = {
  A1: runA1IntakeAck,
  A2: runA2AssignNotify,
  A3: runA3DuplicateFlag,
  A4: runA4AfterHours,
  A5: runTravellerSlaWarnings,
  A6: runTravellerSlaBreaches,
  A7: runA7OnHoldNurture,
  A8: runA8StaleLeadNudge,
  B1: runB1QualificationReminder,
  B2: runB2HandoffPending,
  B3: runFiveNoAnswerB3,
  B4: runB4FollowUpOverdue,
  B5: runB5OnHoldWakeUp,
  B7: runNoNextStepB7,
  C1: runC1QuoteDueReminder,
  C2: runC2QuoteDueEscalation,
  C3: runC3SentQuoteNoResponse,
  C4: runC4QuoteApprovalRouting,
  C5: runC5QuoteExpiringSoon,
  C6: runC6QuoteNotViewedNudge,
  C7: runC7HotQuoteAlert,
  C8: runC8QuoteExpired,
  C9: runC9QuoteAcceptedFollowUp,
  C10: runC10ChangeRequestSla,
  D1: (_now, ctx) => runD1DepositAtAcceptance(ctx ?? {}),
  D7: runD7BalanceReminders,
  D5: runD5InstallmentOverdue,
  D6: runD6DepositUnpaidReminder,
  D8: runD8TcsPanChase,
  async D9(now, ctx) {
    if (ctx?.journeyId || ctx?.changeRequestId) {
      return runD9RefundInitiated(ctx ?? {});
    }
    return runD9RefundQueueSweep(now);
  },
  D10: (_now, ctx) => runD10PaymentPlanAmended(ctx ?? {}),
  E1: (_now, ctx) => runE1PortalDocumentUploaded(ctx ?? {}),
  E2: (_now, ctx) => runE2DocumentVerified(ctx ?? {}),
  E4: (_now, ctx) => runE4DocumentRejected(ctx ?? {}),
  E3: runE3DocumentChase,
  E5: runE5VisaDeadlineChase,
  E6: runE6ReadyToTravelAudit,
  E7: runE7TravelKitReady,
  E8: runE8CoTravellerDocsChase,
  E9: (_now, ctx) => runE9FlightScheduleAlert(ctx ?? {}),
  E10: (_now, ctx) => runE10DestinationRulesChanged(ctx ?? {}),
  D2: (_now, ctx) => runD2PaymentReceived(ctx ?? {}),
  D3: (_now, ctx) => runD3ReceiptSent(ctx ?? {}),
  D4: (_now, ctx) => runD4BankTransferVerify(ctx ?? {}),
  F1: runF1PreDepartureBriefing,
  F2: runF2DepartureDayChecklist,
  F3: runF3DailyCheckInChase,
  F4: runF4ReturnPrepBriefing,
  F5: runF5ReturnDayTouchpoint,
  F6: runF6MissedCheckInStreak,
  F7: runF7SafetyIssueChase,
  F8: runF8PartnerVoucherChase,
  G1: runG1PostTripFeedback,
  G2: runG2AutoCompleteJourneys,
  G3: runG3ReferralNudge,
  G4: runG4GamificationAudit,
  G5: runG5KudosDigest,
  G6: runG6IncentiveAccrualReview,
  G7: runG7PreTravelIncentiveReminder,
  G8: runG8SeasonMissionKickoff,
  H1: runH1ChangeAmendmentFollowUp,
  H2: runH2CancellationTierReminder,
  H3: runH3DateChangeSla,
  H4: runH4TripIssueSla,
  H5: runH5RefundFollowUp,
  H6: runH6PartnerClawbackWatch,
  H7: runH7InsuranceRiderReminder,
  H8: runH8ForceMajeureAlert,
  I1: runI1ReportsSnapshot,
  I2: runI2SlaDigest,
  I3: runI3LeaderboardSnapshot,
  I4: runI4JourneyLifecycleSync,
  I5: runI5IncentiveTravelComplete,
  I6: runI6CapacityForecast,
  I7: runI7DataQualitySweep,
  I8: runI8WebhookHealth,
  async B6(now) {
    const { runHandoffB6 } = await import("./crmHandoffs.js");
    return runHandoffB6(now);
  },
};

/** Automation codes with registered handlers (for smoke / ops). */
export const CRM_AUTOMATION_HANDLER_CODES = Object.freeze(Object.keys(HANDLERS));

/** One catalog sync per warm serverless instance — avoids 77×N upserts per deal ingest. */
let automationCatalogEnsurePromise = null;

export function resetAutomationCatalogCacheForTests() {
  automationCatalogEnsurePromise = null;
}

export async function ensureAutomationCatalog() {
  if (automationCatalogEnsurePromise) return automationCatalogEnsurePromise;
  automationCatalogEnsurePromise = ensureAutomationCatalogOnce().catch((err) => {
    automationCatalogEnsurePromise = null;
    throw err;
  });
  return automationCatalogEnsurePromise;
}

async function ensureAutomationCatalogOnce() {
  const pool = getPool();
  if (!pool) return { ok: false, reason: "no_database" };

  for (const entry of CRM_AUTOMATION_CATALOGUE) {
    await pool.query(
      `INSERT INTO crm_automations (
        code, title, description, phase, stage_group, schedule_kind,
        enabled, test_mode, implementation_status, config
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, false, $8, '{}'::jsonb)
      ON CONFLICT (code) DO UPDATE SET
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        phase = EXCLUDED.phase,
        stage_group = EXCLUDED.stage_group,
        schedule_kind = EXCLUDED.schedule_kind,
        implementation_status = EXCLUDED.implementation_status,
        updated_at = NOW()`,
      [
        entry.code,
        entry.title,
        entry.description,
        entry.phase,
        entry.stageGroup,
        entry.scheduleKind,
        entry.enabled,
        entry.implementation,
      ],
    );
  }

  await pool.query(
    `UPDATE crm_automations SET config = $1::jsonb
     WHERE code = 'D7' AND (config IS NULL OR config = '{}'::jsonb)`,
    [
      JSON.stringify({
        reminders: [
          { offsetDays: -37, taskTitle: "D7: Balance reminder T-37" },
          { offsetDays: -32, taskTitle: "D7: Balance reminder T-32" },
          { offsetDays: -21, taskTitle: "D7: Escalate balance T-21", priority: "high" },
        ],
      }),
    ],
  );

  return { ok: true, count: CRM_AUTOMATION_CATALOGUE.length };
}

async function findSucceededRunByIdempotency(key) {
  const pool = getPool();
  if (!pool || !key) return null;
  const result = await pool.query(
    `SELECT id, automation_code, status, result, started_at, finished_at
     FROM crm_automation_runs
     WHERE idempotency_key = $1 AND status = 'succeeded'
     LIMIT 1`,
    [key],
  );
  return result.rows[0] ?? null;
}

async function loadAutomationDefinition(code) {
  const pool = getPool();
  if (!pool) return null;
  const result = await pool.query(`SELECT * FROM crm_automations WHERE code = $1 LIMIT 1`, [code]);
  return result.rows[0] ?? null;
}

function rowToPublicDefinition(row, lastRun) {
  return {
    code: row.code,
    title: row.title,
    description: row.description,
    phase: row.phase,
    stageGroup: row.stage_group,
    scheduleKind: row.schedule_kind,
    enabled: row.enabled,
    testMode: row.test_mode,
    implementationStatus: row.implementation_status,
    config: row.config ?? {},
    updatedAt: row.updated_at,
    lastRunAt: lastRun?.started_at ?? null,
    lastRunStatus: lastRun?.status ?? null,
    builder: Boolean(CATALOGUE_OVERRIDES[row.code]?.builder),
  };
}

export async function listAutomationDefinitions() {
  const pool = getPool();
  if (!pool) return [];

  await ensureAutomationCatalog();

  const result = await pool.query(
    `SELECT a.*,
      lr.started_at AS last_run_at,
      lr.status AS last_run_status
     FROM crm_automations a
     LEFT JOIN LATERAL (
       SELECT started_at, status FROM crm_automation_runs r
       WHERE r.automation_code = a.code
       ORDER BY started_at DESC
       LIMIT 1
     ) lr ON true
     ORDER BY a.phase, a.stage_group, a.code`,
  );

  return result.rows.map((row) =>
    rowToPublicDefinition(row, row.last_run_at ? { started_at: row.last_run_at, status: row.last_run_status } : null),
  );
}

export async function patchAutomationDefinition(code, patch, actorId = "") {
  const pool = getPool();
  if (!pool) return { error: "Database not configured.", status: 503 };

  const existing = await loadAutomationDefinition(code);
  if (!existing) return { error: "Automation not found.", status: 404 };

  const enabled = patch.enabled !== undefined ? Boolean(patch.enabled) : existing.enabled;
  const testMode = patch.testMode !== undefined ? Boolean(patch.testMode) : existing.test_mode;
  const config =
    patch.config !== undefined ? patch.config : existing.config ?? {};

  const result = await pool.query(
    `UPDATE crm_automations
     SET enabled = $2, test_mode = $3, config = $4::jsonb, updated_at = NOW()
     WHERE code = $1
     RETURNING *`,
    [code, enabled, testMode, JSON.stringify(config)],
  );

  const row = result.rows[0];
  return {
    automation: rowToPublicDefinition(row, null),
    actorId,
  };
}

export async function listAutomationRuns({ code, limit = 50, offset = 0 } = {}) {
  const pool = getPool();
  if (!pool) return { runs: [], total: 0 };

  const lim = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const off = Math.max(Number(offset) || 0, 0);

  const params = [];
  let where = "";
  if (code) {
    params.push(String(code));
    where = "WHERE automation_code = $1";
  }

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS n FROM crm_automation_runs ${where}`,
    params,
  );
  const total = countResult.rows[0]?.n ?? 0;

  params.push(lim, off);
  const limitIdx = params.length - 1;
  const offsetIdx = params.length;

  const result = await pool.query(
    `SELECT id, automation_code, idempotency_key, trigger_kind, status,
            result, error_message, started_at, finished_at, traveller_id
     FROM crm_automation_runs
     ${where}
     ORDER BY started_at DESC
     LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    params,
  );

  return {
    total,
    runs: result.rows.map((r) => ({
      id: r.id,
      automationCode: r.automation_code,
      idempotencyKey: r.idempotency_key,
      triggerKind: r.trigger_kind,
      status: r.status,
      result: r.result,
      errorMessage: r.error_message,
      startedAt: r.started_at,
      finishedAt: r.finished_at,
      travellerId: r.traveller_id,
    })),
  };
}

/**
 * Run one automation with optional idempotency (webhook / intake event).
 */
export async function runAutomation(
  code,
  {
    now = new Date(),
    idempotencyKey = null,
    triggerKind = "scheduled",
    force = false,
    ctx = null,
  } = {},
) {
  const pool = getPool();
  if (!pool) {
    return { ok: true, skipped: true, reason: "no_database" };
  }

  await ensureAutomationCatalog();

  const def = await loadAutomationDefinition(code);
  if (!def) {
    return { ok: false, error: "unknown_automation", code };
  }

  if (!def.enabled) {
    return { ok: true, skipped: true, reason: "disabled", code };
  }

  const travellerId = ctx?.traveller?.id ?? ctx?.travellerId ?? "";
  const paused = await isAutomationPaused(code, {
    travellerId,
    teamId: ctx?.teamId ?? "",
  });
  if (paused) {
    return { ok: true, skipped: true, reason: "paused", code };
  }

  const testDryRun = Boolean(def.test_mode);
  const runCtx = ctx ? { ...ctx, dryRun: testDryRun || ctx.dryRun } : testDryRun ? { dryRun: true } : null;

  if (def.test_mode && triggerKind === "scheduled" && !runCtx?.traveller) {
    return { ok: true, skipped: true, reason: "test_mode", code };
  }

  if (def.implementation_status !== "live" || !HANDLERS[code]) {
    return { ok: true, skipped: true, reason: "not_implemented", code };
  }

  if (code === "B7" && !force && !isB7RunWindow(now)) {
    return { ok: true, skipped: true, reason: "outside_window", code };
  }

  const idemKey = idempotencyKey || null;

  if (idemKey) {
    const prior = await findSucceededRunByIdempotency(idemKey);
    if (prior) {
      return {
        ok: true,
        skipped: true,
        reason: "idempotent_replay",
        code,
        runId: prior.id,
        result: prior.result,
      };
    }
  }

  const runId = randomUUID();
  await pool.query(
    `INSERT INTO crm_automation_runs (
      id, automation_code, idempotency_key, trigger_kind, status, started_at, traveller_id
    ) VALUES ($1, $2, $3, $4, 'running', NOW(), $5)`,
    [runId, code, idemKey, triggerKind, travellerId || null],
  );

  const handler = HANDLERS[code];
  try {
    const result = await handler(now, runCtx);
    await pool.query(
      `UPDATE crm_automation_runs
       SET status = 'succeeded', result = $2::jsonb, finished_at = NOW()
       WHERE id = $1`,
      [runId, JSON.stringify(result ?? {})],
    );
    return { ok: true, code, runId, ...result };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`CRM automation ${code} failed`, err);
    await pool.query(
      `UPDATE crm_automation_runs
       SET status = 'failed', error_message = $2, finished_at = NOW()
       WHERE id = $1`,
      [runId, message.slice(0, 2000)],
    );
    try {
      await createCrmTask(
        {
          taskType: "Review",
          title: `AU3: Fix automation ${code}`,
          description: message.slice(0, 500),
          ownerId: "",
          travellerId: travellerId || null,
          priority: "high",
          channel: "system",
        },
        "system",
      );
    } catch (taskErr) {
      console.error("automation failure task create failed", taskErr);
    }
    return { ok: false, code, runId, error: message };
  }
}

/** Cron entry — all catalogue `every_tick` / `daily_window` live automations. */
export async function runScheduledAutomationTick(now = new Date(), { forceB7 = false } = {}) {
  const { syncTravellersFromDeals } = await import("./crmSyncFromDeals.js");
  await syncTravellersFromDeals();

  const scheduled = CRM_AUTOMATION_CATALOGUE.filter(
    (entry) =>
      entry.implementation === "live" &&
      (entry.scheduleKind === "every_tick" || entry.scheduleKind === "daily_window"),
  );

  /** @type {Record<string, unknown>} */
  const results = { ok: true, engine: "crm_v1" };

  for (const entry of scheduled) {
    const code = entry.code;
    results[code] = await runAutomation(code, {
      now,
      triggerKind: "scheduled",
      force: code === "B7" ? forceB7 : false,
    });
  }

  const { pruneStalePortalUploads } = await import("./crmPortalHygiene.js");
  results.portalPrune = await pruneStalePortalUploads(now);

  return results;
}
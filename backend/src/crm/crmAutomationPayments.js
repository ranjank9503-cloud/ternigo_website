import { getPool } from "../db.js";
import { getTravellerByLegacyDealId } from "./travellers.js";
import { logCrmActivity } from "./crmActivities.js";
import { createCrmTask } from "./crmTasks.js";
import { syncJourneyLifecycleForDeal } from "./crmJourneyState.js";

const MS_HOUR = 60 * 60 * 1000;
const MS_DAY = 24 * MS_HOUR;

async function hasOpenTaskPrefix(travellerId, prefix) {
  const pool = getPool();
  if (!pool || !travellerId) return false;
  const result = await pool.query(
    `SELECT id FROM crm_tasks
     WHERE traveller_id = $1 AND status IN ('open','in_progress')
       AND title LIKE $2 LIMIT 1`,
    [travellerId, `${prefix}%`],
  );
  return result.rows.length > 0;
}

/** D2 — payment confirmed (gateway or manual mark paid). */
export async function runD2PaymentReceived(ctx = {}) {
  const dealId = ctx.dealId;
  const paymentId = ctx.paymentId;
  const amountPaise = ctx.amountPaise;
  if (!dealId) return { ok: true, skipped: true };

  const traveller = await getTravellerByLegacyDealId(dealId);
  const journey = await syncJourneyLifecycleForDeal(dealId, "automation:D2");

  if (traveller?.id) {
    await logCrmActivity({
      travellerId: traveller.id,
      journeyId: journey?.id ?? null,
      channel: "payment",
      direction: "inbound",
      outcome: "payment_received",
      note: `D2: Payment recorded${amountPaise ? ` · ₹${Math.round(amountPaise / 100)}` : ""}${paymentId ? ` (${paymentId.slice(0, 8)})` : ""}`,
      authorId: "automation:D2",
      automated: true,
    });
  }

  return { ok: true, journeyId: journey?.id ?? null };
}

/** D4 — bank / manual transfer needs verification. */
export async function runD4BankTransferVerify(ctx = {}) {
  const dealId = ctx.dealId;
  const installmentId = ctx.installmentId;
  const traveller = dealId ? await getTravellerByLegacyDealId(dealId) : null;
  const travellerId = traveller?.id ?? null;

  if (travellerId) {
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: "D4: Verify bank transfer",
        description: `Match UTR / bank receipt for installment ${installmentId ?? "—"} before marking paid.`,
        ownerId: traveller.ownerId ?? "",
        travellerId,
        priority: "high",
        channel: "system",
        dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      },
      "system",
    );
  }

  return { ok: true };
}

/** D5 — Instalment overdue (pending past due date). */
export async function runD5InstallmentOverdue(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, flagged: 0 };

  const rows = await pool.query(
    `SELECT i.id, i.due_date, i.amount_paise, t.deal_id, t.assigned_ops, t.contact_name
     FROM ops_installments i
     JOIN trip_operations t ON t.id = i.trip_operation_id
     WHERE i.status IN ('pending', 'awaiting_verification')
       AND i.due_date < CURRENT_DATE`,
  );

  let flagged = 0;
  for (const row of rows.rows) {
    const dealId = row.deal_id;
    const traveller = dealId ? await getTravellerByLegacyDealId(dealId) : null;
    const travellerId = traveller?.id ?? null;
    if (!travellerId) continue;

    const dup = await pool.query(
      `SELECT id FROM crm_tasks
       WHERE traveller_id = $1 AND status IN ('open','in_progress')
         AND title LIKE 'D5:%' LIMIT 1`,
      [travellerId],
    );
    if (dup.rows.length) continue;

    const ownerId = String(row.assigned_ops ?? traveller.ownerId ?? "").trim();
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: `D5: Overdue instalment — ${row.contact_name || "Journey"}`,
        description: `Due ${row.due_date} · ₹${Math.round(row.amount_paise / 100)} · chase balance or verify transfer.`,
        ownerId,
        travellerId,
        priority: "high",
        channel: "whatsapp",
        dueAt: now.toISOString(),
      },
      "system",
    );
    flagged += 1;
  }

  return { ok: true, flagged };
}

/** D1 — Quote accepted → deposit due (48h price hold) + AU9 schedule seed. */
export async function runD1DepositAtAcceptance(ctx = {}) {
  const dealId = String(ctx.dealId ?? "").trim();
  if (!dealId) return { ok: true, skipped: true };

  const traveller = ctx.traveller ?? (await getTravellerByLegacyDealId(dealId));
  const travellerId = traveller?.id ?? null;
  if (!travellerId) return { ok: true, skipped: true };

  const { ensurePaymentScheduleForDeal } = await import("./crmPaymentSchedule.js");
  const schedule = await ensurePaymentScheduleForDeal(dealId);

  if (ctx.dryRun) {
    return { ok: true, dryRun: true, schedule };
  }

  if (await hasOpenTaskPrefix(travellerId, "D1:")) {
    return { ok: true, skipped: true, reason: "task_exists" };
  }

  const label = String(ctx.proposalLabel ?? "quote").trim();
  const ownerId = String(traveller.ownerId ?? traveller.assignedTo ?? "").trim();
  const dueAt = new Date(Date.now() + 48 * MS_HOUR).toISOString();

  await createCrmTask(
    {
      taskType: "Follow-up",
      title: `D1: Collect deposit — ${label}`,
      description:
        "25% deposit due within 48h price hold · send payment link on trip portal or Razorpay.",
      ownerId,
      travellerId,
      journeyId: ctx.journeyId ?? null,
      priority: "high",
      channel: "whatsapp",
      dueAt,
    },
    "system",
  );

  await logCrmActivity({
    travellerId,
    channel: "system",
    direction: "internal",
    outcome: "automation",
    note: `D1: Deposit schedule opened for ${label}`,
    authorId: "automation:D1",
    automated: true,
  });

  return { ok: true, schedule };
}

/** D6 — Acceptance without deposit after 24h → reminder task. */
export async function runD6DepositUnpaidReminder(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, reminded: 0 };

  const cutoff = new Date(now.getTime() - MS_DAY);
  const rows = await pool.query(
    `SELECT d.id AS deal_id, d.contact_name, d.assigned_to, d.status,
            t.token_paid_paise, j.id AS journey_id
     FROM deals d
     LEFT JOIN trip_operations t ON t.deal_id = d.id
     LEFT JOIN journeys j ON j.legacy_deal_id = d.id
     WHERE d.status = 'PAYMENT_PENDING'
       AND d.updated_at < $1`,
    [cutoff.toISOString()],
  );

  let reminded = 0;
  for (const row of rows.rows) {
    const tokenPaid = Number(row.token_paid_paise ?? 0);
    if (tokenPaid > 0) continue;

    const paidInst = await pool.query(
      `SELECT 1 FROM ops_installments i
       JOIN trip_operations o ON o.id = i.trip_operation_id
       WHERE o.deal_id = $1 AND i.status = 'paid' LIMIT 1`,
      [row.deal_id],
    );
    if (paidInst.rows.length) continue;

    const traveller = await getTravellerByLegacyDealId(row.deal_id);
    const travellerId = traveller?.id ?? null;
    if (!travellerId || (await hasOpenTaskPrefix(travellerId, "D6:"))) continue;

    const ownerId = String(row.assigned_to ?? traveller.ownerId ?? "").trim();
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: `D6: Deposit unpaid — ${row.contact_name || "Traveller"}`,
        description: "Quote accepted 24h+ ago · no deposit on file · chase before price hold lapses.",
        ownerId,
        travellerId,
        journeyId: row.journey_id ?? null,
        priority: "high",
        channel: "whatsapp",
        dueAt: now.toISOString(),
      },
      "system",
    );
    reminded += 1;
  }

  return { ok: true, reminded };
}

/** D8 — PAN/TCS missing while documents stage active. */
export async function runD8TcsPanChase(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, chased: 0 };

  const ops = await pool.query(
    `SELECT t.deal_id, t.contact_name, t.assigned_ops, j.id AS journey_id, j.destination_label
     FROM trip_operations t
     JOIN journeys j ON j.legacy_deal_id = t.deal_id
     WHERE t.status IN ('C2_SUPPLIERS', 'C3_DOCUMENTS', 'C4_PRE_DEPARTURE')`,
  );

  let chased = 0;
  for (const row of ops.rows) {
    const dealId = row.deal_id;
    const { resolveDocumentRulesForDestination } = await import("./crmDocumentRules.js");
    const rules = await resolveDocumentRulesForDestination(row.destination_label);
    const needsPan = (rules.requiredDocTypes ?? []).includes("pan");
    if (!needsPan) continue;

    const panOk = await pool.query(
      `SELECT 1 FROM journey_portal_uploads
       WHERE deal_id = $1 AND document_type = 'pan' AND status = 'accepted' LIMIT 1`,
      [dealId],
    );
    if (panOk.rows.length) continue;

    const traveller = await getTravellerByLegacyDealId(dealId);
    const travellerId = traveller?.id ?? null;
    if (!travellerId || (await hasOpenTaskPrefix(travellerId, "D8:"))) continue;

    const ownerId = String(row.assigned_ops ?? traveller.ownerId ?? "").trim();
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: `D8: PAN for TCS — ${row.contact_name || row.destination_label || "Journey"}`,
        description: "FM6 requires PAN · ask traveller to upload on L5 portal or collect offline.",
        ownerId,
        travellerId,
        journeyId: row.journey_id ?? null,
        priority: "normal",
        channel: "whatsapp",
        dueAt: now.toISOString(),
      },
      "system",
    );
    chased += 1;
  }

  return { ok: true, chased };
}

/** D9 — Cancellation approved → finance refund processing task. */
export async function runD9RefundInitiated(ctx = {}) {
  const journeyId = String(ctx.journeyId ?? "").trim();
  const changeRequestId = String(ctx.changeRequestId ?? "").trim();
  if (!journeyId) return { ok: true, skipped: true };

  const pool = getPool();
  if (!pool) return { ok: true, skipped: true };

  const j = await pool.query(
    `SELECT j.id, j.journey_number, j.owner_id, j.legacy_deal_id, j.traveller_id
     FROM journeys j WHERE j.id = $1`,
    [journeyId],
  );
  const journey = j.rows[0];
  if (!journey) return { ok: true, skipped: true };

  const travellerId = journey.traveller_id ?? null;
  if (travellerId && (await hasOpenTaskPrefix(travellerId, "D9:"))) {
    return { ok: true, skipped: true, reason: "task_exists" };
  }

  if (ctx.dryRun) {
    return { ok: true, dryRun: true };
  }

  const ownerId = String(journey.owner_id ?? "").trim();
  const title = `D9: Process refund — ${journey.journey_number || journeyId.slice(0, 8)}`;
  await createCrmTask(
    {
      taskType: "Ops",
      title,
      description: `Cancellation approved${changeRequestId ? ` · request ${changeRequestId.slice(0, 8)}` : ""} · initiate refund per AU9 tiers.`,
      ownerId,
      travellerId,
      journeyId: journey.id,
      priority: "high",
      channel: "system",
      dueAt: new Date(Date.now() + 8 * MS_HOUR).toISOString(),
    },
    "system",
  );

  return { ok: true };
}

/** D9 batch — open cancellations in_review 24h+ without D9 task. */
export async function runD9RefundQueueSweep(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, flagged: 0 };

  const cutoff = new Date(now.getTime() - MS_DAY);
  const rows = await pool.query(
    `SELECT c.id, c.journey_id
     FROM crm_journey_change_requests c
     WHERE c.kind = 'cancellation'
       AND c.status = 'in_review'
       AND c.updated_at < $1
     LIMIT 15`,
    [cutoff.toISOString()],
  );

  let flagged = 0;
  for (const row of rows.rows) {
    const res = await runD9RefundInitiated({
      journeyId: row.journey_id,
      changeRequestId: row.id,
    });
    if (res.ok && !res.skipped) flagged += 1;
  }
  return { ok: true, flagged };
}

/** D10 — Payment schedule recalculated after departure change. */
export async function runD10PaymentPlanAmended(ctx = {}) {
  const dealId = String(ctx.dealId ?? "").trim();
  if (!dealId) return { ok: true, skipped: true };

  const traveller = await getTravellerByLegacyDealId(dealId);
  const travellerId = traveller?.id ?? null;
  if (!travellerId) return { ok: true, skipped: true };

  const { getJourneyByLegacyDealId } = await import("./journeys.js");
  const journey = await getJourneyByLegacyDealId(dealId);

  await createCrmTask(
    {
      taskType: "Ops",
      title: "D10: Payment plan updated",
      description: `AU9 T-n instalment dates recalculated${ctx.newDepartureDate ? ` · departure ${ctx.newDepartureDate}` : ""} · confirm traveller comms.`,
      ownerId: traveller.ownerId ?? "",
      travellerId,
      journeyId: journey?.id ?? null,
      priority: "normal",
      channel: "system",
      dueAt: new Date(Date.now() + MS_DAY).toISOString(),
    },
    "system",
  );

  return { ok: true };
}
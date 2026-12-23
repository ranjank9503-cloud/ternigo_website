import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";
import { getDealById } from "../deals.js";
import { getJourneyByLegacyDealId } from "./journeys.js";

/** AU9 default T-n offsets (days before departure) for balance installments. */
export const DEFAULT_AU9_OFFSETS = [-45, -30, -14];

function addDays(isoDate, days) {
  const d = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function getAu9Offsets() {
  try {
    const { getAu9InstallmentOffsets } = await import("./crmOpsPolicies.js");
    return await getAu9InstallmentOffsets();
  } catch {
    return DEFAULT_AU9_OFFSETS;
  }
}

/**
 * Create ops_installments for remaining balance after token (AU9 MVP).
 */
export async function ensurePaymentScheduleForTripOp(tripOperationId) {
  const pool = getPool();
  if (!pool || !tripOperationId) return { skipped: true };

  const { getTripOperationById } = await import("../tripOperations.js");
  const { listInstallmentsForTrip, createInstallment } = await import("../opsInstallments.js");
  const op = await getTripOperationById(tripOperationId);
  if (!op?.dealId) return { skipped: true };

  const existing = await listInstallmentsForTrip(tripOperationId);
  if (existing.length > 0) return { skipped: true, reason: "has_installments" };

  const total = Number(op.totalSellingPaise ?? 0);
  const token = Number(op.tokenPaidPaise ?? 0);
  const balance = Math.max(0, total - token);
  if (balance < 100) return { skipped: true, reason: "no_balance" };

  const journey = await getJourneyByLegacyDealId(op.dealId);
  const deal = await getDealById(op.dealId);
  const departure =
    op.departureDate ?? journey?.departureDate ?? deal?.departureDate ?? null;
  if (!departure) return { skipped: true, reason: "no_departure" };

  const offsets = await getAu9Offsets();
  const slice = offsets.length;
  const per = Math.floor(balance / slice);
  let remainder = balance - per * slice;
  const created = [];

  for (let i = 0; i < slice; i += 1) {
    const amount = per + (i === slice - 1 ? remainder : 0);
    if (amount < 100) continue;
    const due = addDays(departure, offsets[i]);
    if (!due) continue;
    const result = await createInstallment(tripOperationId, {
      dueDate: due,
      amountPaise: amount,
    });
    if (result.installment) created.push(result.installment);
  }

  return { created: created.length, installments: created };
}

export async function ensurePaymentScheduleForDeal(dealId) {
  const { getTripOperationByDealId } = await import("../tripOperations.js");
  const op = await getTripOperationByDealId(dealId);
  if (!op) return { skipped: true, reason: "no_op" };
  return ensurePaymentScheduleForTripOp(op.id);
}

/** Shift installment due dates when departure moves (AU9 T-n recalc). */
export async function recalcPaymentScheduleForDeal(dealId, newDepartureDate) {
  const pool = getPool();
  if (!pool || !dealId || !newDepartureDate) return { updated: 0 };

  const { getTripOperationByDealId } = await import("../tripOperations.js");
  const op = await getTripOperationByDealId(dealId);
  if (!op) return { updated: 0 };

  const offsets = await getAu9Offsets();
  const result = await pool.query(
    `SELECT id FROM ops_installments
     WHERE trip_operation_id = $1 AND status = 'pending'
     ORDER BY due_date ASC`,
    [op.id],
  );

  let updated = 0;
  for (let i = 0; i < result.rows.length && i < offsets.length; i += 1) {
    const due = addDays(newDepartureDate, offsets[i]);
    if (!due) continue;
    await pool.query(`UPDATE ops_installments SET due_date = $2, updated_at = NOW() WHERE id = $1`, [
      result.rows[i].id,
      due,
    ]);
    updated += 1;
  }

  await pool.query(`UPDATE trip_operations SET departure_date = $2, updated_at = NOW() WHERE id = $1`, [
    op.id,
    newDepartureDate,
  ]);

  if (updated > 0) {
    try {
      const { runAutomation } = await import("./crmAutomationEngine.js");
      await runAutomation("D10", {
        triggerKind: "event",
        idempotencyKey: `D10:recalc:${dealId}:${newDepartureDate}`,
        ctx: { dealId, newDepartureDate },
      });
    } catch (err) {
      console.error("D10 payment plan amended automation error", err);
    }
  }

  return { updated };
}
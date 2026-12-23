import { getPool } from "../db.js";
import { nextReceiptNumber } from "./crmSequences.js";
import { logCrmActivity } from "./crmActivities.js";
import { getTravellerByLegacyDealId } from "./travellers.js";
import { deliverAutomatedMessage } from "./crmAutomationMessaging.js";

async function runD3ReceiptDelivery({ dealId, receiptNumber, amountPaise, traveller }) {
  const t =
    traveller ?? (dealId ? await getTravellerByLegacyDealId(dealId) : null);
  if (!t?.id) return { ok: true, skipped: true };

  const amountInr =
    amountPaise != null ? Math.round(Number(amountPaise) / 100) : null;

  await logCrmActivity({
    travellerId: t.id,
    channel: "payment",
    direction: "outbound",
    outcome: "receipt_sent",
    note: `D3: Receipt ${receiptNumber}${amountInr != null ? ` · ₹${amountInr}` : ""}`,
    authorId: "automation:D3",
    automated: true,
  });

  try {
    await deliverAutomatedMessage({
      traveller: t,
      templateCode: "D3_PAYMENT_RECEIPT",
      automationCode: "D3",
      variables: {
        receiptNumber,
        amountInr: amountInr != null ? String(amountInr) : "",
      },
    });
  } catch {
    /* template may be missing in MVP */
  }

  try {
    const { runAutomation } = await import("./crmAutomationEngine.js");
    await runAutomation("D3", {
      triggerKind: "event",
      idempotencyKey: `D3:rc:${receiptNumber}`,
      ctx: { dealId, receiptNumber, amountPaise, travellerId: t.id },
    });
  } catch (err) {
    console.error("D3 automation run error", err);
  }

  return { ok: true };
}

/** Assign FY receipt to a paid `deal_payments` row (idempotent). */
export async function issueReceiptForDealPayment(paymentId, paidAt = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true };

  const row = await pool.query(`SELECT * FROM deal_payments WHERE id = $1`, [paymentId]);
  const pay = row.rows[0];
  if (!pay || pay.status !== "PAID") {
    return { ok: false, error: "not_paid" };
  }
  if (pay.receipt_number) {
    return { ok: true, receiptNumber: pay.receipt_number, existing: true };
  }

  const { receiptNumber, fyYear } = await nextReceiptNumber(paidAt);
  await pool.query(
    `UPDATE deal_payments SET receipt_number = $2, receipt_fy_year = $3, updated_at = NOW() WHERE id = $1`,
    [paymentId, receiptNumber, fyYear],
  );

  void runD3ReceiptDelivery({
    dealId: pay.deal_id,
    receiptNumber,
    amountPaise: pay.amount_paise,
  });

  return { ok: true, receiptNumber, fyYear };
}

/** Assign FY receipt when an installment is verified/paid (idempotent). */
export async function issueReceiptForInstallment(installmentId, paidAt = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true };

  const ex = await pool.query(
    `SELECT i.*, t.deal_id
     FROM ops_installments i
     JOIN trip_operations t ON t.id = i.trip_operation_id
     WHERE i.id = $1`,
    [installmentId],
  );
  const inst = ex.rows[0];
  if (!inst || inst.status !== "paid") {
    return { ok: false, error: "not_paid" };
  }
  if (inst.receipt_number) {
    return { ok: true, receiptNumber: inst.receipt_number, existing: true };
  }

  const { receiptNumber, fyYear } = await nextReceiptNumber(paidAt);
  await pool.query(
    `UPDATE ops_installments SET receipt_number = $2, updated_at = NOW() WHERE id = $1`,
    [installmentId, receiptNumber],
  );

  void runD3ReceiptDelivery({
    dealId: inst.deal_id,
    receiptNumber,
    amountPaise: inst.amount_paise,
  });

  return { ok: true, receiptNumber, fyYear };
}

/** D3 — event hook when receipt already issued (logging only if replayed). */
export async function runD3ReceiptSent(ctx = {}) {
  if (!ctx.receiptNumber) return { ok: true, skipped: true };
  return { ok: true, receiptNumber: ctx.receiptNumber };
}
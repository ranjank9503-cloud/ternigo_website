import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { AUTO_PAYMENT_METHODS } from "./opsManagement.js";
import { createOpsTask } from "./opsTasks.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const installmentsFile = join(dataDir, "ops-installments.json");

function loadJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf8"));
}

function saveJson(path, data) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2));
}

function mapRow(row) {
  return {
    id: row.id,
    tripOperationId: row.trip_operation_id ?? row.tripOperationId,
    dueDate: row.due_date ? String(row.due_date).slice(0, 10) : row.dueDate,
    amountPaise: row.amount_paise ?? row.amountPaise,
    status: row.status,
    paymentMethod: row.payment_method ?? row.paymentMethod ?? "",
    paidAt: row.paid_at ? row.paid_at.toISOString() : row.paidAt ?? null,
    receiptNumber: row.receipt_number ?? row.receiptNumber ?? "",
    utrReference: row.utr_reference ?? row.utrReference ?? "",
    verificationStatus: row.verification_status ?? row.verificationStatus ?? "na",
    createdAt: row.created_at.toISOString?.() ?? row.createdAt,
    updatedAt: row.updated_at.toISOString?.() ?? row.updatedAt,
  };
}

function isBankTransferMethod(method) {
  const m = String(method ?? "").toLowerCase();
  return m === "bank_transfer" || m === "bank" || m === "neft" || m === "imps" || m === "upi_manual";
}

export async function listInstallmentsForTrip(tripOperationId) {
  const pool = getPool();
  if (!pool) {
    return loadJson(installmentsFile, [])
      .filter((i) => i.tripOperationId === tripOperationId)
      .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)))
      .map(mapRow);
  }
  const result = await pool.query(
    `SELECT * FROM ops_installments WHERE trip_operation_id = $1 ORDER BY due_date ASC`,
    [tripOperationId],
  );
  return result.rows.map(mapRow);
}

export async function createInstallment(tripOperationId, body) {
  const dueDate = String(body.dueDate ?? "").trim();
  let amountPaise;
  if (body.amountPaise != null) amountPaise = Math.round(Number(body.amountPaise));
  else if (body.amountInr != null) amountPaise = Math.round(Number(body.amountInr) * 100);
  if (!dueDate || !Number.isFinite(amountPaise) || amountPaise < 100) {
    return { error: "dueDate and amountInr/amountPaise required.", status: 400 };
  }

  const id = randomUUID();
  const now = new Date().toISOString();
  const row = {
    id,
    tripOperationId,
    dueDate,
    amountPaise,
    status: "pending",
    paymentMethod: "",
    paidAt: null,
    createdAt: now,
    updatedAt: now,
  };

  const pool = getPool();
  if (!pool) {
    const all = loadJson(installmentsFile, []);
    all.push(row);
    saveJson(installmentsFile, all);
  } else {
    await pool.query(
      `INSERT INTO ops_installments (
         id, trip_operation_id, due_date, amount_paise, status, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,'pending',$5,$5)`,
      [id, tripOperationId, dueDate, amountPaise, now],
    );
  }
  return { installment: mapRow(row) };
}

export async function markInstallmentPaid(installmentId, body) {
  const method = String(body.paymentMethod ?? "payment_gateway").trim();
  const utrReference = String(body.utrReference ?? body.utr ?? "").trim().slice(0, 64);
  const pool = getPool();
  const now = new Date().toISOString();
  const bankFlow = isBankTransferMethod(method);

  let installment;
  if (!pool) {
    const all = loadJson(installmentsFile, []);
    const idx = all.findIndex((i) => i.id === installmentId);
    if (idx < 0) return { error: "Not found.", status: 404 };
    all[idx].paymentMethod = method;
    all[idx].utrReference = utrReference;
    all[idx].verificationStatus = bankFlow ? "pending" : "na";
    all[idx].status = bankFlow ? "awaiting_verification" : "paid";
    if (!bankFlow) all[idx].paidAt = now;
    all[idx].updatedAt = now;
    saveJson(installmentsFile, all);
    installment = mapRow(all[idx]);
  } else {
    const ex = await pool.query(`SELECT * FROM ops_installments WHERE id = $1`, [installmentId]);
    if (!ex.rows[0]) return { error: "Not found.", status: 404 };
    if (bankFlow) {
      await pool.query(
        `UPDATE ops_installments SET
           status = 'awaiting_verification',
           payment_method = $2,
           utr_reference = $3,
           verification_status = 'pending',
           paid_at = NULL,
           updated_at = $4
         WHERE id = $1`,
        [installmentId, method, utrReference, now],
      );
    } else {
      await pool.query(
        `UPDATE ops_installments SET
           status = 'paid',
           payment_method = $2,
           utr_reference = $3,
           verification_status = 'na',
           paid_at = $4,
           updated_at = $4
         WHERE id = $1`,
        [installmentId, method, utrReference, now],
      );
    }
    const row = await pool.query(`SELECT * FROM ops_installments WHERE id = $1`, [installmentId]);
    installment = mapRow(row.rows[0]);
  }

  if (!AUTO_PAYMENT_METHODS.has(method) && !bankFlow) {
    await createOpsTask({
      tripOperationId: installment.tripOperationId,
      taskType: "collect_installment",
      title: `Verify manual payment (${method})`,
      dueInHours: 24,
      metadata: { installmentId },
    });
  }

  if (bankFlow && installment.status !== "paid") {
    void (async () => {
      try {
        const { getTripOperationById } = await import("./tripOperations.js");
        const op = await getTripOperationById(installment.tripOperationId);
        const { syncOpsPaymentFromDeal } = await import("./opsPipeline.js");
        await syncOpsPaymentFromDeal(op?.dealId, installment.amountPaise, "bank_pending");
      } catch {
        /* optional */
      }
    })();
  }

  if (!bankFlow && installment.status === "paid") {
    void (async () => {
      try {
        const { issueReceiptForInstallment } = await import("./crm/crmPaymentReceipts.js");
        await issueReceiptForInstallment(installmentId, new Date(now));
        const { getTripOperationById } = await import("./tripOperations.js");
        const op = await getTripOperationById(installment.tripOperationId);
        if (op?.dealId) {
          const { runD2PaymentReceived } = await import("./crm/crmAutomationPayments.js");
          await runD2PaymentReceived({
            dealId: op.dealId,
            amountPaise: installment.amountPaise,
          });
        }
      } catch (err) {
        console.error("installment receipt/D2 error", err);
      }
    })();
  }

  if (bankFlow) {
    void (async () => {
      try {
        const { getTripOperationById } = await import("./tripOperations.js");
        const op = await getTripOperationById(installment.tripOperationId);
        const { runD4BankTransferVerify } = await import("./crm/crmAutomationPayments.js");
        await runD4BankTransferVerify({
          dealId: op?.dealId,
          installmentId,
        });
        const { runAutomation } = await import("./crm/crmAutomationEngine.js");
        await runAutomation("D4", {
          triggerKind: "event",
          idempotencyKey: `D4:inst:${installmentId}`,
          ctx: { dealId: op?.dealId, installmentId },
        });
      } catch (err) {
        console.error("D4 bank verify automation error", err);
      }
    })();
  }

  return { installment };
}

export async function verifyInstallmentBankTransfer(installmentId, body = {}, actorId = "") {
  const utrReference = String(body.utrReference ?? body.utr ?? "").trim().slice(0, 64);
  const pool = getPool();
  const now = new Date().toISOString();

  let installment;
  if (!pool) {
    const all = loadJson(installmentsFile, []);
    const idx = all.findIndex((i) => i.id === installmentId);
    if (idx < 0) return { error: "Not found.", status: 404 };
    if (all[idx].status !== "awaiting_verification") {
      return { error: "Installment is not awaiting bank verification.", status: 400 };
    }
    all[idx].status = "paid";
    all[idx].verificationStatus = "verified";
    all[idx].paidAt = now;
    if (utrReference) all[idx].utrReference = utrReference;
    all[idx].updatedAt = now;
    saveJson(installmentsFile, all);
    installment = mapRow(all[idx]);
  } else {
    const ex = await pool.query(`SELECT * FROM ops_installments WHERE id = $1`, [installmentId]);
    if (!ex.rows[0]) return { error: "Not found.", status: 404 };
    if (ex.rows[0].status !== "awaiting_verification") {
      return { error: "Installment is not awaiting bank verification.", status: 400 };
    }
    await pool.query(
      `UPDATE ops_installments SET
         status = 'paid',
         verification_status = 'verified',
         paid_at = $2,
         utr_reference = COALESCE(NULLIF($3, ''), utr_reference),
         updated_at = $2
       WHERE id = $1`,
      [installmentId, now, utrReference],
    );
    const row = await pool.query(`SELECT * FROM ops_installments WHERE id = $1`, [installmentId]);
    installment = mapRow(row.rows[0]);
  }

  void (async () => {
    try {
      const { issueReceiptForInstallment } = await import("./crm/crmPaymentReceipts.js");
      await issueReceiptForInstallment(installmentId, new Date(now));
      const { getTripOperationById } = await import("./tripOperations.js");
      const op = await getTripOperationById(installment.tripOperationId);
      if (op?.dealId) {
        const { syncOpsPaymentFromDeal } = await import("./opsPipeline.js");
        await syncOpsPaymentFromDeal(op.dealId, installment.amountPaise, "bank_transfer");
        const { runD2PaymentReceived } = await import("./crm/crmAutomationPayments.js");
        await runD2PaymentReceived({
          dealId: op.dealId,
          amountPaise: installment.amountPaise,
        });
        const { runAutomation } = await import("./crm/crmAutomationEngine.js");
        await runAutomation("D2", {
          triggerKind: "event",
          idempotencyKey: `D2:inst:${installmentId}`,
          ctx: { dealId: op.dealId, installmentId, amountPaise: installment.amountPaise, verifiedBy: actorId },
        });
      }
    } catch (err) {
      console.error("verify installment receipt error", err);
    }
  })();

  return { installment };
}

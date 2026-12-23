import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { getDealById } from "./deals.js";
import { listProposalsForDeal } from "./dealProposals.js";
import { createRazorpayPaymentLink } from "./razorpay.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const paymentsFile = join(dataDir, "deal-payments.json");

function loadJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf8"));
}

function saveJson(path, data) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2));
}

function mapPaymentRow(row) {
  return {
    id: row.id,
    dealId: row.deal_id ?? row.dealId,
    proposalId: row.proposal_id ?? row.proposalId ?? null,
    amountPaise: row.amount_paise ?? row.amountPaise,
    currency: row.currency ?? "INR",
    status: row.status,
    razorpayPaymentLinkId: row.razorpay_payment_link_id ?? row.razorpayPaymentLinkId ?? "",
    paymentLinkUrl: row.payment_link_url ?? row.paymentLinkUrl ?? "",
    paidAt: row.paid_at ? row.paid_at.toISOString() : row.paidAt ?? null,
    receiptNumber: row.receipt_number ?? row.receiptNumber ?? "",
    receiptFyYear: row.receipt_fy_year ?? row.receiptFyYear ?? null,
    createdAt: row.created_at.toISOString?.() ?? row.createdAt,
    updatedAt: row.updated_at.toISOString?.() ?? row.updatedAt,
  };
}

export async function listPaymentsForDeal(dealId) {
  const pool = getPool();
  if (!pool) {
    return loadJson(paymentsFile, [])
      .filter((p) => p.dealId === dealId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(mapPaymentRow);
  }
  const result = await pool.query(
    `SELECT * FROM deal_payments WHERE deal_id = $1 ORDER BY created_at DESC`,
    [dealId],
  );
  return result.rows.map(mapPaymentRow);
}

export function summarizeDealTokenPayments(payments) {
  if (!payments?.length) {
    return { tokenStatus: "none", tokenAmountPaise: 0, tokenPaidAt: null };
  }
  const paid = payments.find((p) => p.status === "PAID");
  if (paid) {
    return {
      tokenStatus: "paid",
      tokenAmountPaise: paid.amountPaise,
      tokenPaidAt: paid.paidAt ?? null,
    };
  }
  const pending = payments.find((p) => p.status === "PENDING");
  if (pending) {
    return {
      tokenStatus: "pending",
      tokenAmountPaise: pending.amountPaise,
      tokenPaidAt: null,
    };
  }
  return { tokenStatus: "none", tokenAmountPaise: 0, tokenPaidAt: null };
}

export async function resolveTokenContextFromPayment(dealId, paymentId) {
  const payments = await listPaymentsForDeal(dealId);
  const payment = payments.find((p) => p.id === paymentId);
  if (!payment || payment.status !== "PAID") return null;

  let totalSellingPaise = payment.amountPaise;
  if (payment.proposalId) {
    const proposals = await listProposalsForDeal(dealId);
    const proposal = proposals.find((p) => p.id === payment.proposalId);
    if (proposal?.amountPaise) {
      totalSellingPaise = Math.max(proposal.amountPaise, payment.amountPaise);
    }
  }

  return {
    tokenPaidPaise: payment.amountPaise,
    totalSellingPaise,
    opsPipelineStatus: "TOKEN_PAID",
  };
}

export async function attachTokenSummariesToDeals(deals) {
  if (!deals?.length) return deals ?? [];
  const pool = getPool();
  if (!pool) {
    const all = loadJson(paymentsFile, []);
    return deals.map((deal) => ({
      ...deal,
      ...summarizeDealTokenPayments(all.filter((p) => p.dealId === deal.id)),
    }));
  }
  const ids = deals.map((d) => d.id);
  const result = await pool.query(
    `SELECT * FROM deal_payments WHERE deal_id = ANY($1::uuid[]) ORDER BY created_at DESC`,
    [ids],
  );
  const byDeal = new Map();
  for (const row of result.rows) {
    const dealId = row.deal_id;
    if (!byDeal.has(dealId)) byDeal.set(dealId, []);
    byDeal.get(dealId).push(mapPaymentRow(row));
  }
  return deals.map((deal) => ({
    ...deal,
    ...summarizeDealTokenPayments(byDeal.get(deal.id) ?? []),
  }));
}

export async function createDealPaymentLink(dealId, body) {
  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };

  let amountPaise = Math.round(Number(body.amountPaise));
  let proposalId = body.proposalId ? String(body.proposalId) : null;

  if (proposalId) {
    const proposals = await listProposalsForDeal(dealId);
    const proposal = proposals.find((p) => p.id === proposalId);
    if (!proposal) return { error: "Proposal not found.", status: 404 };
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      amountPaise = proposal.amountPaise;
    }
  } else if (body.amountInr != null) {
    amountPaise = Math.round(Number(body.amountInr) * 100);
  }

  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    return { error: "amountPaise, amountInr, or proposalId with amount is required.", status: 400 };
  }

  const paymentId = randomUUID();
  const referenceId = `deal-${deal.dealNumber}-${paymentId.slice(0, 8)}`;
  const linkResult = await createRazorpayPaymentLink({
    amountPaise,
    description: String(
      body.description ??
        `Ternigo token — DEAL-${String(deal.dealNumber).padStart(4, "0")}`,
    ),
    referenceId,
    customer: {
      name: deal.contactName || "Traveler",
      email: deal.contactEmail || "traveler@example.com",
      contact: deal.contactPhone || "9999999999",
    },
    callbackUrl: body.callbackUrl,
  });

  if (linkResult.error) {
    return { error: linkResult.error, status: linkResult.status ?? 502 };
  }

  const now = new Date().toISOString();
  const payment = {
    id: paymentId,
    dealId,
    proposalId,
    amountPaise,
    currency: "INR",
    status: "PENDING",
    razorpayPaymentLinkId: linkResult.paymentLinkId,
    paymentLinkUrl: linkResult.shortUrl,
    paidAt: null,
    createdAt: now,
    updatedAt: now,
    mock: linkResult.mock,
  };

  const pool = getPool();
  if (!pool) {
    const all = loadJson(paymentsFile, []);
    all.push(payment);
    saveJson(paymentsFile, all);
  } else {
    await pool.query(
      `INSERT INTO deal_payments (
         id, deal_id, proposal_id, amount_paise, currency, status,
         razorpay_payment_link_id, payment_link_url, paid_at, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        paymentId,
        dealId,
        proposalId,
        amountPaise,
        "INR",
        "PENDING",
        linkResult.paymentLinkId,
        linkResult.shortUrl,
        null,
        now,
        now,
      ],
    );
  }

  if (deal.status !== "PAYMENT_PENDING" && deal.status !== "CLOSED_WON") {
    const { transitionDeal } = await import("./deals.js");
    await transitionDeal(dealId, {
      toStatus: "PAYMENT_PENDING",
      nextFollowUpAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
      message: "Token payment link created.",
    });
  }

  try {
    const { notifyTravelerPaymentLink } = await import("./travelerNotifications.js");
    await notifyTravelerPaymentLink(deal, mapPaymentRow(payment));
  } catch (err) {
    console.error("traveler payment link notification error", err);
  }

  return { payment: mapPaymentRow(payment) };
}

export async function markDealPaymentPaid(paymentId, source = "manual") {
  const pool = getPool();
  let payment;
  if (!pool) {
    const all = loadJson(paymentsFile, []);
    const idx = all.findIndex((p) => p.id === paymentId);
    if (idx < 0) return { error: "Payment not found.", status: 404 };
    if (all[idx].status === "PAID") return { payment: mapPaymentRow(all[idx]) };
    all[idx].status = "PAID";
    all[idx].paidAt = new Date().toISOString();
    all[idx].updatedAt = all[idx].paidAt;
    saveJson(paymentsFile, all);
    payment = mapPaymentRow(all[idx]);
  } else {
    const row = await pool.query(`SELECT * FROM deal_payments WHERE id = $1`, [paymentId]);
    if (!row.rows[0]) return { error: "Payment not found.", status: 404 };
    if (row.rows[0].status === "PAID") {
      return { payment: mapPaymentRow(row.rows[0]) };
    }
    const paidAt = new Date();
    await pool.query(
      `UPDATE deal_payments SET status = 'PAID', paid_at = $2, updated_at = $2 WHERE id = $1`,
      [paymentId, paidAt],
    );
    const updated = await pool.query(`SELECT * FROM deal_payments WHERE id = $1`, [paymentId]);
    payment = mapPaymentRow(updated.rows[0]);
  }

  const deal = await getDealById(payment.dealId);
  if (deal && deal.status !== "CLOSED_WON") {
    const { transitionDeal } = await import("./deals.js");
    await transitionDeal(payment.dealId, {
      toStatus: "CLOSED_WON",
      message: `Token payment received (${source}).`,
    });
  }
  const { handoverDealToTripOperations } = await import("./tripOperations.js");
  await handoverDealToTripOperations(payment.dealId, { paymentId: payment.id });

  const { syncOpsPaymentFromDeal } = await import("./opsPipeline.js");
  await syncOpsPaymentFromDeal(payment.dealId, payment.amountPaise, "payment_gateway");

  void (async () => {
    try {
      const { issueReceiptForDealPayment } = await import("./crm/crmPaymentReceipts.js");
      const receipt = await issueReceiptForDealPayment(payment.id, payment.paidAt ? new Date(payment.paidAt) : new Date());
      if (receipt.receiptNumber) {
        payment = { ...payment, receiptNumber: receipt.receiptNumber, receiptFyYear: receipt.fyYear ?? null };
      }
    } catch (err) {
      console.error("FY receipt issue error", err);
    }
    try {
      const { runD2PaymentReceived } = await import("./crm/crmAutomationPayments.js");
      await runD2PaymentReceived({
        dealId: payment.dealId,
        paymentId: payment.id,
        amountPaise: payment.amountPaise,
      });
      const { runAutomation } = await import("./crm/crmAutomationEngine.js");
      await runAutomation("D2", {
        triggerKind: "event",
        idempotencyKey: `D2:pay:${payment.id}`,
        ctx: { dealId: payment.dealId, paymentId: payment.id, amountPaise: payment.amountPaise },
      });
    } catch (err) {
      console.error("D2 payment automation error", err);
    }
  })();

  return { payment };
}

export async function markPaymentPaidByRazorpayLinkId(linkId) {
  const pool = getPool();
  if (!pool) {
    const all = loadJson(paymentsFile, []);
    const match = all.find((p) => p.razorpayPaymentLinkId === linkId);
    if (!match) return { error: "Payment not found for link.", status: 404 };
    return markDealPaymentPaid(match.id, "razorpay_webhook");
  }
  const result = await pool.query(
    `SELECT id FROM deal_payments WHERE razorpay_payment_link_id = $1 LIMIT 1`,
    [linkId],
  );
  if (!result.rows[0]) return { error: "Payment not found for link.", status: 404 };
  return markDealPaymentPaid(result.rows[0].id, "razorpay_webhook");
}

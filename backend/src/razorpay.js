/**
 * Razorpay Payment Links (Phase 3).
 * https://razorpay.com/docs/api/payments/payment-links/
 */

import { createHmac } from "node:crypto";

function isConfigured() {
  return Boolean(
    String(process.env.RAZORPAY_KEY_ID ?? "").trim() &&
      String(process.env.RAZORPAY_KEY_SECRET ?? "").trim(),
  );
}

function authHeader() {
  const keyId = String(process.env.RAZORPAY_KEY_ID ?? "").trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET ?? "").trim();
  const token = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  return `Basic ${token}`;
}

/**
 * @param {{ amountPaise: number, currency?: string, description: string, customer: { name: string, email: string, contact: string }, referenceId: string, callbackUrl?: string }} input
 */
export async function createRazorpayPaymentLink(input) {
  const amountPaise = Math.round(Number(input.amountPaise));
  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    return { error: "Amount must be at least ₹1 (100 paise).", status: 400 };
  }

  if (!isConfigured()) {
    const mockId = `mock_pl_${input.referenceId.slice(0, 8)}`;
    const base =
      String(process.env.PUBLIC_APP_URL ?? process.env.CORS_ORIGIN ?? "http://localhost:3000")
        .split(",")[0]
        .trim()
        .replace(/\/$/, "");
    return {
      paymentLinkId: mockId,
      shortUrl: `${base}/admin/crm/requests?mock_payment=${mockId}`,
      status: "created",
      mock: true,
    };
  }

  const body = {
    amount: amountPaise,
    currency: input.currency ?? "INR",
    description: input.description.slice(0, 255),
    reference_id: input.referenceId.slice(0, 40),
    customer: {
      name: input.customer.name.slice(0, 120),
      email: input.customer.email.slice(0, 120),
      contact: input.customer.contact.slice(0, 20),
    },
    notify: { sms: false, email: true },
    reminder_enable: true,
    callback_url: input.callbackUrl,
    callback_method: "get",
  };

  const res = await fetch("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof data.error?.description === "string"
        ? data.error.description
        : "Could not create Razorpay payment link.";
    return { error: msg, status: res.status >= 400 && res.status < 500 ? res.status : 502 };
  }

  return {
    paymentLinkId: data.id,
    shortUrl: data.short_url,
    status: data.status,
    mock: false,
  };
}

export function verifyRazorpayWebhookSignature(rawBody, signature) {
  const secret = String(process.env.RAZORPAY_WEBHOOK_SECRET ?? "").trim();
  if (!secret) {
    return process.env.NODE_ENV !== "production";
  }
  if (!signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return expected === signature;
}

import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { normalizePhoneUsername } from "./users.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const notificationsFile = join(dataDir, "traveler-notifications.json");

const TRAVELER_STATUS_MESSAGES = {
  NEW_INGESTED: "We received your trip request and will review it soon.",
  DISCOVERY_PENDING: "Our team is reviewing your itinerary and travel details.",
  QUOTE_IN_PROGRESS: "We're building a personalised quote for your trip.",
  PROPOSAL_SENT: "Your trip quote is ready — check your account for details.",
  REVISION_REQUESTED: "We're updating your plan based on your feedback.",
  TRIP_DEFERRED: "Your trip has been deferred — we'll follow up when you're ready.",
  PAYMENT_PENDING: "Your trip is ready to confirm — pay your deposit when you're ready.",
  ON_HOLD: "Your trip is on hold — we'll reach out on the date we agreed.",
  CLOSED_WON: "Your trip is confirmed. We're preparing final details for you.",
  CLOSED_LOST: "This trip enquiry was closed. Contact us if you'd like to plan again.",
};

function loadFileNotifications() {
  if (!existsSync(notificationsFile)) return [];
  try {
    return JSON.parse(readFileSync(notificationsFile, "utf8"));
  } catch {
    return [];
  }
}

function saveFileNotifications(rows) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(notificationsFile, `${JSON.stringify(rows, null, 2)}\n`);
}

function mapRow(row) {
  return {
    id: row.id,
    userId: row.user_id ?? row.userId,
    kind: row.kind ?? "general",
    title: row.title ?? "",
    body: row.body ?? "",
    href: row.href ?? null,
    readAt: row.read_at?.toISOString?.() ?? row.readAt ?? null,
    createdAt:
      row.created_at?.toISOString?.() ?? row.createdAt ?? new Date().toISOString(),
    metadata: row.metadata ?? {},
  };
}

export async function createTravelerNotification(input) {
  const userId = String(input.userId ?? "").trim();
  const title = String(input.title ?? "").trim();
  const body = String(input.body ?? "").trim();
  if (!userId || !title) return null;

  const notification = {
    id: randomUUID(),
    userId,
    kind: String(input.kind ?? "general").trim() || "general",
    title,
    body: body || title,
    href: input.href ? String(input.href).trim() : null,
    readAt: null,
    createdAt: new Date().toISOString(),
    metadata: input.metadata && typeof input.metadata === "object" ? input.metadata : {},
  };

  const pool = getPool();
  if (!pool) {
    const all = loadFileNotifications();
    all.unshift(notification);
    saveFileNotifications(all.slice(0, 5000));
    return notification;
  }

  await pool.query(
    `INSERT INTO traveler_notifications (
       id, user_id, kind, title, body, href, metadata, read_at, created_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, NULL, NOW())`,
    [
      notification.id,
      userId,
      notification.kind,
      notification.title,
      notification.body,
      notification.href,
      JSON.stringify(notification.metadata),
    ],
  );
  return notification;
}

export async function listTravelerNotifications(userId, { limit = 50 } = {}) {
  const uid = String(userId ?? "").trim();
  if (!uid) return { notifications: [], unreadCount: 0 };

  const pool = getPool();
  const cap = Math.min(Math.max(Number(limit) || 50, 1), 100);

  if (!pool) {
    const all = loadFileNotifications().filter((n) => n.userId === uid);
    const notifications = all.slice(0, cap);
    const unreadCount = all.filter((n) => !n.readAt).length;
    return { notifications, unreadCount };
  }

  const result = await pool.query(
    `SELECT id, user_id, kind, title, body, href, metadata, read_at, created_at
     FROM traveler_notifications
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [uid, cap],
  );
  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS n FROM traveler_notifications WHERE user_id = $1 AND read_at IS NULL`,
    [uid],
  );
  return {
    notifications: result.rows.map(mapRow),
    unreadCount: Number(countResult.rows[0]?.n ?? 0),
  };
}

export async function countUnreadTravelerNotifications(userId) {
  const { unreadCount } = await listTravelerNotifications(userId, { limit: 1 });
  return unreadCount;
}

export async function markTravelerNotificationRead(userId, notificationId) {
  const uid = String(userId ?? "").trim();
  const id = String(notificationId ?? "").trim();
  if (!uid || !id) return { error: "Invalid notification.", status: 400 };

  const pool = getPool();
  const now = new Date();

  if (!pool) {
    const all = loadFileNotifications();
    const idx = all.findIndex((n) => n.id === id && n.userId === uid);
    if (idx < 0) return { error: "Notification not found.", status: 404 };
    all[idx].readAt = now.toISOString();
    saveFileNotifications(all);
    return { notification: all[idx] };
  }

  const result = await pool.query(
    `UPDATE traveler_notifications SET read_at = $3
     WHERE id = $1 AND user_id = $2
     RETURNING id, user_id, kind, title, body, href, metadata, read_at, created_at`,
    [id, uid, now],
  );
  if (!result.rows[0]) return { error: "Notification not found.", status: 404 };
  return { notification: mapRow(result.rows[0]) };
}

export async function markAllTravelerNotificationsRead(userId) {
  const uid = String(userId ?? "").trim();
  if (!uid) return { error: "Invalid user.", status: 400 };

  const pool = getPool();
  const now = new Date();

  if (!pool) {
    const all = loadFileNotifications();
    for (const n of all) {
      if (n.userId === uid && !n.readAt) n.readAt = now.toISOString();
    }
    saveFileNotifications(all);
    return { ok: true };
  }

  await pool.query(
    `UPDATE traveler_notifications SET read_at = $2 WHERE user_id = $1 AND read_at IS NULL`,
    [uid, now],
  );
  return { ok: true };
}

export async function resolveUserIdsForDeal(deal) {
  const ids = new Set();
  if (!deal) return [];

  const pool = getPool();
  const email = String(deal.contactEmail ?? "").trim().toLowerCase();
  const phoneDigits = normalizePhoneUsername(deal.contactPhone ?? "");

  if (pool) {
    const bookingId = String(deal.bookingId ?? "").trim();
    if (bookingId) {
      const booking = await pool.query(`SELECT user_id FROM journey_bookings WHERE id = $1`, [
        bookingId,
      ]);
      if (booking.rows[0]?.user_id) ids.add(booking.rows[0].user_id);
    }
    if (email || phoneDigits) {
      const users = await pool.query(
        `SELECT id FROM users
         WHERE ($1 <> '' AND LOWER(email) = LOWER($1))
            OR ($2 <> '' AND username = $2)
            OR ($2 <> '' AND regexp_replace(COALESCE(phone, ''), '\\D', '', 'g') = $2)`,
        [email, phoneDigits],
      );
      for (const row of users.rows) ids.add(row.id);
    }
    return [...ids];
  }

  if (deal.bookingId) {
    try {
      const bookingsPath = join(dataDir, "bookings.json");
      if (existsSync(bookingsPath)) {
        const bookings = JSON.parse(readFileSync(bookingsPath, "utf8"));
        const b = bookings.find((x) => x.id === deal.bookingId);
        if (b?.userId) ids.add(b.userId);
      }
    } catch {
      /* ignore */
    }
  }

  return [...ids];
}

function accountTripHref(deal, bookingId) {
  if (bookingId) return `/booking/confirmed/${bookingId}`;
  return "/account";
}

function dealTitle(deal) {
  const label = String(deal.destinationLabel ?? "Your trip").trim() || "Your trip";
  const num = deal.dealNumber != null ? `DEAL-${String(deal.dealNumber).padStart(4, "0")}` : null;
  return num ? `${label} (${num})` : label;
}

export async function notifyTravelersForDealStatusChange(deal, fromStatus, toStatus) {
  if (!deal || fromStatus === toStatus) return;
  const userIds = await resolveUserIdsForDeal(deal);
  if (!userIds.length) return;

  const tripLabel = dealTitle(deal);
  const body =
    TRAVELER_STATUS_MESSAGES[toStatus] ??
    `Your trip status was updated to ${toStatus.replace(/_/g, " ").toLowerCase()}.`;
  const title =
    toStatus === "CLOSED_WON"
      ? "Trip confirmed"
      : toStatus === "PAYMENT_PENDING"
        ? "Ready to pay deposit"
        : toStatus === "PROPOSAL_SENT"
          ? "Your quote is ready"
          : "Trip update";

  const href = accountTripHref(deal, deal.bookingId);

  await Promise.all(
    userIds.map((userId) =>
      createTravelerNotification({
        userId,
        kind: "trip_status",
        title,
        body: `${tripLabel}: ${body}`,
        href,
        metadata: { dealId: deal.id, fromStatus, toStatus, dealNumber: deal.dealNumber },
      }),
    ),
  );
}

export async function notifyTravelerBookingReceived(userId, booking) {
  const uid = String(userId ?? "").trim();
  if (!uid || !booking) return;
  const name = String(booking.destinationName ?? "your trip").trim();
  await createTravelerNotification({
    userId: uid,
    kind: "booking",
    title: "Booking request received",
    body: `We received your ${name} itinerary. Track progress anytime in your account.`,
    href: `/booking/confirmed/${booking.id}`,
    metadata: { bookingId: booking.id },
  });
}

export async function notifyTravelerPaymentLink(deal, payment) {
  const userIds = await resolveUserIdsForDeal(deal);
  if (!userIds.length || !payment?.paymentLinkUrl) return;
  const amountInr = Math.round(Number(payment.amountPaise) / 100);
  const tripLabel = dealTitle(deal);
  await Promise.all(
    userIds.map((userId) =>
      createTravelerNotification({
        userId,
        kind: "payment",
        title: "Payment link ready",
        body: `${tripLabel}: Pay ${amountInr > 0 ? `₹${amountInr.toLocaleString("en-IN")}` : "your deposit"} to confirm your trip.`,
        href: payment.paymentLinkUrl,
        metadata: {
          dealId: deal.id,
          paymentId: payment.id,
          external: true,
        },
      }),
    ),
  );
}

export async function notifyTravelerReferralBonus(userId, amountInr) {
  const uid = String(userId ?? "").trim();
  if (!uid) return;
  await createTravelerNotification({
    userId: uid,
    kind: "wallet",
    title: "Referral bonus credited",
    body: `₹${Math.round(amountInr).toLocaleString("en-IN")} was added to your wallet for a successful referral.`,
    href: "/account",
    metadata: { amountInr: Math.round(amountInr) },
  });
}

export async function notifyTravelerPaymentReceived(deal) {
  const userIds = await resolveUserIdsForDeal(deal);
  if (!userIds.length) return;
  const tripLabel = dealTitle(deal);
  await Promise.all(
    userIds.map((userId) =>
      createTravelerNotification({
        userId,
        kind: "payment",
        title: "Payment received",
        body: `${tripLabel}: Thank you — we've received your payment.`,
        href: accountTripHref(deal, deal.bookingId),
        metadata: { dealId: deal.id },
      }),
    ),
  );
}

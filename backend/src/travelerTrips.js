import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { getTravelerPublicProfile, normalizePhoneUsername } from "./users.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const bookingsFile = join(dataDir, "bookings.json");
const inquiriesFile = join(dataDir, "inquiries.json");
const dealsFile = join(dataDir, "deals.json");

const PORTAL_DEAL_STATUSES = new Set([
  "PROPOSAL_SENT",
  "REVISION_REQUESTED",
  "PAYMENT_PENDING",
  "CLOSED_WON",
]);

function portalHrefForDeal(dealId, dealStatus, phase) {
  if (!dealId) return null;
  if (phase === "confirmed" || phase === "completed") {
    return `/trips/portal/${dealId}`;
  }
  if (dealStatus && PORTAL_DEAL_STATUSES.has(dealStatus)) {
    return `/trips/portal/${dealId}`;
  }
  return null;
}

const TRAVELER_DEAL_STATUS_LABELS = {
  NEW_INGESTED: "Waiting for Ternigo",
  DISCOVERY_PENDING: "Waiting for Ternigo",
  QUOTE_IN_PROGRESS: "Waiting for Ternigo",
  PROPOSAL_SENT: "Review your quote",
  REVISION_REQUESTED: "Waiting for Ternigo",
  TRIP_DEFERRED: "Trip deferred",
  PAYMENT_PENDING: "Pay deposit",
  ON_HOLD: "On hold",
  CLOSED_WON: "Confirmed",
  CLOSED_LOST: "Closed",
};

function todayIsoUtc() {
  return new Date().toISOString().slice(0, 10);
}

function tripEndDateIso(startDate, dayCount) {
  const start = String(startDate ?? "").trim();
  const days = Number(dayCount);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !Number.isFinite(days) || days < 1) {
    return null;
  }
  const date = new Date(`${start}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + (days - 1));
  return date.toISOString().slice(0, 10);
}

function classifyBookingPhase(booking) {
  const status = String(booking.status ?? "").trim();
  if (status === "cancelled") return "cancelled";
  if (status === "pending" || status === "contacted") return "planning";
  if (status === "confirmed") {
    const dayCount = Array.isArray(booking.days) ? booking.days.length : 0;
    const end = tripEndDateIso(booking.startDate, dayCount);
    if (end && end < todayIsoUtc()) return "completed";
    return "confirmed";
  }
  return "planning";
}

function toPublicTripSummary(item) {
  return item;
}

function travelerDealStatusLabel(dealStatus) {
  const key = String(dealStatus ?? "").trim();
  if (!key) return null;
  return TRAVELER_DEAL_STATUS_LABELS[key] ?? "Waiting for Ternigo";
}

function mapInquiryToTrip(inquiry, deal) {
  const label =
    inquiry.packageLabel?.trim() ||
    inquiry.destination?.trim() ||
    "Trip enquiry";
  const dealStatus = deal?.status ?? null;
  const statusLabel = dealStatus
    ? travelerDealStatusLabel(dealStatus)
    : "Waiting for Ternigo";
  const notes = String(inquiry.notes ?? "").trim();
  const tripContext = inquiry.tripContext && typeof inquiry.tripContext === "object"
    ? inquiry.tripContext
    : {};
  const slots = tripContext.slots && typeof tripContext.slots === "object" ? tripContext.slots : {};
  const travelers =
    slots.travelers != null && Number.isFinite(Number(slots.travelers))
      ? Math.round(Number(slots.travelers))
      : null;
  const startDate = slots.startDate ? String(slots.startDate).slice(0, 10) : null;

  return toPublicTripSummary({
    kind: "inquiry",
    id: inquiry.id,
    phase: dealStatus === "CLOSED_LOST" ? "cancelled" : "enquiry",
    status: dealStatus ?? "enquiry",
    statusLabel,
    destinationLabel: label,
    travelStyle: inquiry.travelStyle ?? "",
    duration: inquiry.duration ?? "",
    travelers,
    startDate,
    endDate: null,
    dayCount: inquiry.itineraryDayCount ?? null,
    createdAt: inquiry.createdAt,
    href: null,
    packageLabel: inquiry.packageLabel?.trim() || null,
    notesPreview: notes ? notes.slice(0, 280) : null,
    dealStatus,
    dealNumber: deal?.dealNumber ?? null,
    dealId: deal?.dealId ?? null,
    portalHref: portalHrefForDeal(deal?.dealId, dealStatus, dealStatus === "CLOSED_WON" ? "confirmed" : "enquiry"),
    updatedAt: deal?.updatedAt ?? inquiry.createdAt,
  });
}

function mapBookingToTrip(booking, deal) {
  const phase = classifyBookingPhase(booking);
  const dayCount = Array.isArray(booking.days) ? booking.days.length : 0;
  const endDate = tripEndDateIso(booking.startDate, dayCount);
  const statusLabels = {
    pending: "Waiting for Ternigo",
    contacted: "Waiting for Ternigo",
    confirmed: phase === "completed" ? "Trip completed" : "Confirmed",
    cancelled: "Cancelled",
  };
  const status = String(booking.status ?? "pending");
  const dealStatus = deal?.status ?? null;
  let statusLabel = statusLabels[status] ?? status;
  if (dealStatus && phase === "planning") {
    const fromDeal = travelerDealStatusLabel(dealStatus);
    if (fromDeal) statusLabel = fromDeal;
  }
  let href = null;
  if (booking.shareToken && booking.finalizedAt) {
    href = `/booking/shared/${booking.shareToken}`;
  } else if (phase === "confirmed" || phase === "completed" || phase === "planning") {
    href = `/booking/confirmed/${booking.id}`;
  }

  const meta = booking.itineraryMeta && typeof booking.itineraryMeta === "object"
    ? booking.itineraryMeta
    : {};
  const estimatedTotal =
    meta.estimatedTotal != null && Number.isFinite(Number(meta.estimatedTotal))
      ? Number(meta.estimatedTotal)
      : null;
  const walletAppliedInr =
    meta.walletAppliedInr != null && Number.isFinite(Number(meta.walletAppliedInr))
      ? Number(meta.walletAppliedInr)
      : null;

  return toPublicTripSummary({
    kind: "booking",
    id: booking.id,
    phase,
    status,
    statusLabel,
    destinationLabel: booking.destinationName ?? booking.destinationSlug ?? "Your trip",
    travelStyle: booking.travelStyle ?? "",
    duration: booking.duration ?? "",
    travelers: booking.travelers ?? null,
    startDate: booking.startDate ?? null,
    endDate,
    dayCount: dayCount || null,
    createdAt: booking.createdAt,
    href,
    notesPreview: String(booking.contact?.notes ?? "").trim().slice(0, 280) || null,
    dealStatus,
    dealNumber: deal?.dealNumber ?? null,
    dealId: deal?.dealId ?? null,
    portalHref: portalHrefForDeal(deal?.dealId, dealStatus, phase),
    estimatedTotal,
    walletAppliedInr,
    updatedAt: deal?.updatedAt ?? booking.createdAt,
  });
}

function contactMatchesUser(contact, user) {
  const email = String(contact?.email ?? "").trim().toLowerCase();
  const userEmail = String(user.email ?? "").trim().toLowerCase();
  const phone = normalizePhoneUsername(contact?.phone ?? "");
  const userPhone = normalizePhoneUsername(user.phone ?? user.username ?? "");
  if (userEmail && email && email === userEmail) return true;
  if (userPhone && phone && phone === userPhone) return true;
  return false;
}

function inquiryMatchesUser(inquiry, user) {
  const email = String(inquiry.email ?? "").trim().toLowerCase();
  const userEmail = String(user.email ?? "").trim().toLowerCase();
  const phone = normalizePhoneUsername(inquiry.phone ?? "");
  const userPhone = normalizePhoneUsername(user.phone ?? user.username ?? "");
  if (userEmail && email && email === userEmail) return true;
  if (userPhone && phone && phone === userPhone) return true;
  return false;
}

function loadBookingsFile() {
  if (!existsSync(bookingsFile)) return [];
  return JSON.parse(readFileSync(bookingsFile, "utf8"));
}

function loadInquiriesFile() {
  if (!existsSync(inquiriesFile)) return [];
  return JSON.parse(readFileSync(inquiriesFile, "utf8"));
}

function loadDealsFile() {
  if (!existsSync(dealsFile)) return [];
  return JSON.parse(readFileSync(dealsFile, "utf8"));
}

function dealKey(sourceType, sourceId) {
  return `${sourceType}:${sourceId}`;
}

async function loadDealStatusMap(inquiryIds, bookingIds) {
  const map = new Map();
  const pool = getPool();

  if (!pool) {
    for (const deal of loadDealsFile()) {
      const sourceType = deal.sourceType ?? deal.source_type;
      const sourceId = deal.sourceId ?? deal.source_id;
      if (!sourceType || !sourceId) continue;
      if (
        (sourceType === "inquiry" && inquiryIds.includes(sourceId)) ||
        (sourceType === "booking" && bookingIds.includes(sourceId))
      ) {
        map.set(dealKey(sourceType, sourceId), {
          dealId: deal.id,
          status: deal.status,
          dealNumber: deal.dealNumber ?? deal.deal_number,
          updatedAt: deal.updatedAt ?? deal.updated_at ?? deal.createdAt,
        });
      }
    }
    return map;
  }

  if (!inquiryIds.length && !bookingIds.length) return map;

  const result = await pool.query(
    `SELECT id, source_type, source_id, status, deal_number, updated_at
     FROM deals
     WHERE (source_type = 'inquiry' AND source_id = ANY($1::uuid[]))
        OR (source_type = 'booking' AND source_id = ANY($2::uuid[]))`,
    [inquiryIds, bookingIds],
  );

  for (const row of result.rows) {
    map.set(dealKey(row.source_type, row.source_id), {
      dealId: row.id,
      status: row.status,
      dealNumber: row.deal_number,
      updatedAt: row.updated_at?.toISOString?.() ?? String(row.updated_at ?? ""),
    });
  }
  return map;
}

function bookingBelongsToUser(booking, userId, user) {
  if (booking.userId && booking.userId === userId) return true;
  return contactMatchesUser(booking.contact, user);
}

export async function listTravelerTrips(userId) {
  const user = await getTravelerPublicProfile(userId);
  if (!user) {
    return { error: "Account not found.", status: 404 };
  }

  const pool = getPool();
  let bookings = [];
  let inquiries = [];

  if (!pool) {
    bookings = loadBookingsFile().filter((b) => bookingBelongsToUser(b, userId, user));
    inquiries = loadInquiriesFile().filter((i) => inquiryMatchesUser(i, user));
  } else {
    const phoneDigits = normalizePhoneUsername(user.phone ?? user.username ?? "");
    const bookingResult = await pool.query(
      `SELECT id, destination_slug, destination_name, travel_style, duration,
              start_date, travelers, itinerary, contact, status, created_at,
              user_id, share_token, itinerary_meta, finalized_at
       FROM journey_bookings
       WHERE user_id = $1
          OR LOWER(contact->>'email') = LOWER($2)
          OR regexp_replace(COALESCE(contact->>'phone', ''), '\\D', '', 'g') = $3
       ORDER BY created_at DESC`,
      [userId, user.email ?? "", phoneDigits],
    );
    bookings = bookingResult.rows.map((row) => ({
      id: row.id,
      destinationSlug: row.destination_slug,
      destinationName: row.destination_name,
      travelStyle: row.travel_style,
      duration: row.duration,
      startDate: row.start_date ? row.start_date.toISOString().slice(0, 10) : null,
      travelers: row.travelers,
      days: row.itinerary,
      contact: row.contact,
      status: row.status,
      createdAt: row.created_at.toISOString(),
      userId: row.user_id,
      shareToken: row.share_token,
      finalizedAt: row.finalized_at ? row.finalized_at.toISOString() : null,
      itineraryMeta: row.itinerary_meta ?? {},
    }));

    const inquiryResult = await pool.query(
      `SELECT id, destination, travel_style, duration, full_name, email, phone, notes,
              package_slug, package_label, itinerary_day_count, trip_context, created_at
       FROM journey_inquiries
       WHERE LOWER(email) = LOWER($1)
          OR regexp_replace(COALESCE(phone, ''), '\\D', '', 'g') = $2
       ORDER BY created_at DESC`,
      [user.email ?? "", phoneDigits],
    );
    inquiries = inquiryResult.rows.map((row) => ({
      id: row.id,
      destination: row.destination,
      travelStyle: row.travel_style,
      duration: row.duration,
      fullName: row.full_name,
      email: row.email,
      phone: row.phone,
      notes: row.notes ?? "",
      packageLabel: row.package_label,
      itineraryDayCount: row.itinerary_day_count,
      tripContext: row.trip_context ?? {},
      createdAt: row.created_at.toISOString(),
    }));
  }

  const inquiryIds = inquiries.map((i) => i.id);
  const bookingIds = bookings.map((b) => b.id);
  const dealMap = await loadDealStatusMap(inquiryIds, bookingIds);

  const bookingTrips = bookings.map((b) =>
    mapBookingToTrip(b, dealMap.get(dealKey("booking", b.id))),
  );
  const inquiryTrips = inquiries.map((i) =>
    mapInquiryToTrip(i, dealMap.get(dealKey("inquiry", i.id))),
  );

  const trips = [...bookingTrips, ...inquiryTrips].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const grouped = {
    enquiry: trips.filter((t) => t.phase === "enquiry"),
    planning: trips.filter((t) => t.phase === "planning"),
    confirmed: trips.filter((t) => t.phase === "confirmed"),
    completed: trips.filter((t) => t.phase === "completed"),
    cancelled: trips.filter((t) => t.phase === "cancelled"),
  };

  return { trips, grouped, status: 200 };
}

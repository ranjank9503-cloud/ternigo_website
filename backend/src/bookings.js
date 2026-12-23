import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getDurationNames, getTravelStyleNames } from "./catalog.js";
import { toIsoDateOnly } from "./dateUtils.js";
import { buildItinerary, durationToDayCount, getDestinationBySlug, resolveItineraryDaysMedia } from "./destinations.js";
import { getCatalogDocument } from "./catalog.js";
import { isLive } from "./publish.js";
import { getPool } from "./db.js";
import { normalizeActivity } from "./itineraryMeta.js";
import { upsertUserFromContact } from "./users.js";
import { createDealFromBooking } from "./deals.js";
import { normalizeAttribution } from "./leadAttribution.js";
import { debitTravelerWalletForBooking, getTravelerWalletSummary } from "./travelerWallet.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const dataFile = join(dataDir, "bookings.json");

const BOOKING_SELECT = `
  id, destination_slug, destination_name, travel_style, duration,
  start_date, travelers, itinerary, contact, status, created_at,
  user_id, share_token, itinerary_meta, finalized_at
`;

function loadBookings() {
  if (!existsSync(dataFile)) return [];
  return JSON.parse(readFileSync(dataFile, "utf8"));
}

function writeBookings(all) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(dataFile, JSON.stringify(all, null, 2));
}

function saveBookingToFile(booking) {
  const all = loadBookings();
  all.push(booking);
  writeBookings(all);
}

function sanitizePartyMeta(raw) {
  if (!raw || typeof raw !== "object") return undefined;
  const adults = Math.max(0, Math.min(20, Math.round(Number(raw.adults) || 0)));
  const children = Math.max(0, Math.min(20, Math.round(Number(raw.children) || 0)));
  const infants = Math.max(0, Math.min(20, Math.round(Number(raw.infants) || 0)));
  const pets = Math.max(0, Math.min(10, Math.round(Number(raw.pets) || 0)));
  if (adults + children + infants < 1) return undefined;
  return {
    adults: adults > 0 ? adults : 1,
    children,
    infants,
    pets,
    total: (adults > 0 ? adults : 1) + children + infants,
  };
}

function sanitizeItineraryMeta(raw, extras = {}) {
  const meta = raw && typeof raw === "object" ? raw : {};
  const segments = Array.isArray(meta.segments) ? meta.segments : [];
  const route = Array.isArray(meta.route) ? meta.route : [];
  const tripIncludes = String(meta.tripIncludes ?? "").trim();
  const tripExcludes = String(meta.tripExcludes ?? "").trim();
  const tripNotes = String(meta.tripNotes ?? "").trim();
  const packagePrice =
    meta.packagePrice !== undefined ? Number(meta.packagePrice) : extras.packagePrice;
  const estimatedTotal =
    meta.estimatedTotal !== undefined ? Number(meta.estimatedTotal) : extras.estimatedTotal;
  const party = sanitizePartyMeta(meta.party);
  const walletAppliedInr =
    meta.walletAppliedInr !== undefined ? Number(meta.walletAppliedInr) : extras.walletAppliedInr;
  const amountDueInr =
    meta.amountDueInr !== undefined ? Number(meta.amountDueInr) : extras.amountDueInr;
  const referralCode =
    meta.referralCode !== undefined ? String(meta.referralCode).trim() : extras.referralCode;
  const referrerUserId =
    meta.referrerUserId !== undefined ? String(meta.referrerUserId).trim() : extras.referrerUserId;

  return {
    segments,
    route,
    tripIncludes,
    tripExcludes,
    tripNotes,
    ...(Number.isFinite(packagePrice) && packagePrice >= 0 ? { packagePrice } : {}),
    ...(Number.isFinite(estimatedTotal) && estimatedTotal >= 0 ? { estimatedTotal } : {}),
    ...(Number.isFinite(walletAppliedInr) && walletAppliedInr > 0 ? { walletAppliedInr } : {}),
    ...(Number.isFinite(amountDueInr) && amountDueInr >= 0 ? { amountDueInr } : {}),
    ...(referralCode ? { referralCode } : {}),
    ...(referrerUserId ? { referrerUserId } : {}),
    ...(party ? { party } : {}),
  };
}

async function saveBookingToDb(booking) {
  const pool = getPool();
  if (!pool) {
    if (process.env.VERCEL) {
      throw new Error(
        "DATABASE_URL is not set. Add a Postgres URL (e.g. Neon) in the Vercel project env vars.",
      );
    }
    saveBookingToFile(booking);
    return;
  }

  await pool.query(
    `INSERT INTO journey_bookings (
      id, destination_slug, destination_name, travel_style, duration,
      start_date, travelers, itinerary, contact, status, created_at,
      user_id, share_token, itinerary_meta, finalized_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10, $11, $12, $13, $14::jsonb, $15)`,
    [
      booking.id,
      booking.destinationSlug,
      booking.destinationName,
      booking.travelStyle,
      booking.duration,
      toIsoDateOnly(booking.startDate),
      booking.travelers,
      JSON.stringify(booking.days),
      JSON.stringify(booking.contact),
      booking.status,
      booking.createdAt,
      booking.userId || null,
      booking.shareToken,
      JSON.stringify(booking.itineraryMeta ?? {}),
      booking.finalizedAt || null,
    ],
  );
}

function sanitizeDays(days) {
  if (!Array.isArray(days)) return [];
  return days.map((day, index) => ({
    dayNumber: Number(day.dayNumber) || index + 1,
    date: day.date ? String(day.date).trim() : undefined,
    title: String(day.title ?? `Day ${index + 1}`).trim(),
    summary: String(day.summary ?? "").trim(),
    ...(day.segmentId ? { segmentId: String(day.segmentId).trim() } : {}),
    ...(day.image ? { image: String(day.image).trim() } : {}),
    ...(Array.isArray(day.gallery) && day.gallery.length
      ? { gallery: day.gallery.map((g) => String(g).trim()).filter(Boolean) }
      : {}),
    activities: Array.isArray(day.activities)
      ? day.activities.map((activity) => normalizeActivity(activity, { allowSelected: true }))
      : [],
    customRequests: Array.isArray(day.customRequests)
      ? day.customRequests
          .map((request) => String(request ?? "").trim())
          .filter(Boolean)
      : [],
  }));
}

function mapBookingRow(row) {
  const itineraryMeta = sanitizeItineraryMeta(row.itinerary_meta ?? {});
  return {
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
    userId: row.user_id ?? null,
    shareToken: row.share_token ?? null,
    itineraryMeta,
    finalizedAt: row.finalized_at ? row.finalized_at.toISOString() : null,
    ...(itineraryMeta.packagePrice !== undefined ? { packagePrice: itineraryMeta.packagePrice } : {}),
    ...(itineraryMeta.estimatedTotal !== undefined
      ? { estimatedTotal: itineraryMeta.estimatedTotal }
      : {}),
    segments: itineraryMeta.segments,
    route: itineraryMeta.route,
    tripIncludes: itineraryMeta.tripIncludes,
    tripExcludes: itineraryMeta.tripExcludes,
    tripNotes: itineraryMeta.tripNotes,
  };
}

function durationLabelForDayCount(dayCount) {
  const n = Math.max(1, Math.round(Number(dayCount) || 0));
  return `${n} day${n === 1 ? "" : "s"}`;
}

/** Catalog bands (5 - 7 Days) or explicit labels from fixed-length package booking (e.g. 10 days). */
function isAcceptedBookingDuration(duration, dayCount) {
  const label = String(duration ?? "").trim();
  const days = Math.max(0, Math.round(Number(dayCount) || 0));
  if (!label) return days > 0;
  if (getDurationNames().has(label)) return true;
  if (days > 0 && durationToDayCount(label) === days) return true;
  const normalized = label.toLowerCase().replace(/\s+/g, " ").trim();
  const match = normalized.match(/^(\d+)\s*days?$/);
  if (match && Number(match[1]) === days) return true;
  return false;
}

function mapBookingFile(item) {
  const itineraryMeta = sanitizeItineraryMeta(item.itineraryMeta ?? {}, {
    packagePrice: item.packagePrice,
    estimatedTotal: item.estimatedTotal,
  });
  return {
    ...item,
    itineraryMeta,
    shareToken: item.shareToken ?? null,
    userId: item.userId ?? null,
    finalizedAt: item.finalizedAt ?? null,
    segments: itineraryMeta.segments,
    route: itineraryMeta.route,
    tripIncludes: itineraryMeta.tripIncludes,
    tripExcludes: itineraryMeta.tripExcludes,
    tripNotes: itineraryMeta.tripNotes,
    packagePrice: itineraryMeta.packagePrice ?? item.packagePrice,
    estimatedTotal: itineraryMeta.estimatedTotal ?? item.estimatedTotal,
  };
}

async function enrichBookingMedia(booking) {
  if (!booking) return null;
  return {
    ...booking,
    days: await resolveItineraryDaysMedia(booking.days),
  };
}

export async function createBooking(body, options = {}) {
  const authUserId = options.userId ? String(options.userId).trim() : null;
  const destinationSlug = String(body.destinationSlug ?? "").trim();
  const destination = getDestinationBySlug(destinationSlug);
  if (!destination) {
    return { error: "Unknown destination.", status: 400 };
  }
  const catalogPlace = getCatalogDocument().places.find((p) => p.slug === destinationSlug);
  if (!catalogPlace || !isLive(catalogPlace)) {
    return { error: "This package is not available for booking.", status: 400 };
  }

  const travelStyle = String(body.travelStyle ?? "").trim();
  let duration = String(body.duration ?? "").trim();
  if (!getTravelStyleNames().has(travelStyle)) {
    return { error: "Invalid travel style.", status: 400 };
  }

  function sanitizeParty(raw) {
    const party = raw && typeof raw === "object" ? raw : {};
    const adults = Math.max(0, Math.min(20, Math.round(Number(party.adults) || 0)));
    const children = Math.max(0, Math.min(20, Math.round(Number(party.children) || 0)));
    const infants = Math.max(0, Math.min(20, Math.round(Number(party.infants) || 0)));
    const pets = Math.max(0, Math.min(10, Math.round(Number(party.pets) || 0)));
    const hasParty = adults + children + infants > 0;
    if (hasParty) {
      const safeAdults = adults > 0 ? adults : 1;
      return {
        adults: safeAdults,
        children,
        infants,
        pets,
        total: safeAdults + children + infants,
      };
    }
    return null;
  }

  const party = sanitizeParty(body.party);
  let travelers = party ? party.total : Number(body.travelers);
  if (!Number.isFinite(travelers) || travelers < 1 || travelers > 20) {
    return { error: "Travelers must be between 1 and 20.", status: 400 };
  }

  const startDate = String(body.startDate ?? "").trim();
  if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    return { error: "Start date must be YYYY-MM-DD.", status: 400 };
  }

  const contact = body.contact ?? {};
  const fullName = String(contact.fullName ?? "").trim();
  const email = String(contact.email ?? "").trim();
  const phone = String(contact.phone ?? "").trim();
  const notes = String(contact.notes ?? "").trim();

  if (!fullName || !email || !phone) {
    return { error: "Name, email, and phone are required.", status: 400 };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Invalid email address.", status: 400 };
  }

  const userResult = await upsertUserFromContact({ fullName, email, phone });
  if (userResult.error) {
    return { error: userResult.error, status: userResult.status };
  }

  let days = sanitizeDays(body.days);
  if (!days.length) {
    if (!duration) {
      return { error: "Invalid duration.", status: 400 };
    }
    days = buildItinerary(destinationSlug, durationToDayCount(duration)).days;
  }

  if (!isAcceptedBookingDuration(duration, days.length)) {
    return { error: "Invalid duration.", status: 400 };
  }
  if (!duration) {
    duration = durationLabelForDayCount(days.length);
  }

  const packagePrice =
    body.packagePrice !== undefined ? Number(body.packagePrice) : destination.packagePrice;
  const estimatedTotal =
    body.estimatedTotal !== undefined ? Number(body.estimatedTotal) : undefined;

  let walletApplyInr = Math.round(Number(body.walletApplyInr) || 0);
  if (walletApplyInr < 0) walletApplyInr = 0;

  if (walletApplyInr > 0) {
    if (!authUserId) {
      return { error: "Sign in to use wallet balance on this booking.", status: 401 };
    }
    if (authUserId !== userResult.user.id) {
      return { error: "Wallet can only be used on your own account.", status: 403 };
    }
    const wallet = await getTravelerWalletSummary(authUserId);
    if (wallet.error) {
      return { error: wallet.error, status: wallet.status };
    }
    const maxFromWallet = Math.floor((wallet.balancePaise ?? 0) / 100);
    if (walletApplyInr > maxFromWallet) {
      return { error: "Wallet balance is lower than the amount you selected.", status: 400 };
    }
    if (Number.isFinite(estimatedTotal) && estimatedTotal > 0 && walletApplyInr > estimatedTotal) {
      walletApplyInr = Math.round(estimatedTotal);
    }
  }

  const amountDueInr =
    Number.isFinite(estimatedTotal) && estimatedTotal > 0
      ? Math.max(0, Math.round(estimatedTotal) - walletApplyInr)
      : undefined;

  const itineraryMeta = sanitizeItineraryMeta(
    {
      segments: body.segments,
      route: body.route,
      tripIncludes: body.tripIncludes,
      tripExcludes: body.tripExcludes,
      tripNotes: body.tripNotes,
      packagePrice,
      estimatedTotal,
      walletAppliedInr: walletApplyInr > 0 ? walletApplyInr : undefined,
      amountDueInr,
      ...(party ? { party } : {}),
    },
    { packagePrice, estimatedTotal, walletAppliedInr: walletApplyInr, amountDueInr },
  );

  const attribution = normalizeAttribution(body.attribution ?? {}, { channel: "booking" });

  const booking = {
    id: randomUUID(),
    destinationSlug,
    destinationName: destination.inquiryName,
    travelStyle,
    duration,
    startDate: startDate || null,
    travelers,
    days,
    contact: { fullName, email, phone, notes },
    itineraryMeta,
    userId: userResult.user.id,
    shareToken: randomUUID(),
    finalizedAt: null,
    status: "pending",
    attribution,
    createdAt: new Date().toISOString(),
  };

  await saveBookingToDb(booking);

  if (walletApplyInr > 0) {
    const debit = await debitTravelerWalletForBooking({
      userId: userResult.user.id,
      bookingId: booking.id,
      amountInr: walletApplyInr,
      note: `Booking ${booking.destinationName}`,
    });
    if (debit.error) {
      return { error: debit.error, status: debit.status };
    }
  }

  try {
    await createDealFromBooking(mapBookingFile(booking));
  } catch (err) {
    console.error("deal from booking error", err);
  }

  if (userResult.user.id) {
    try {
      const { notifyTravelerBookingReceived } = await import("./travelerNotifications.js");
      await notifyTravelerBookingReceived(userResult.user.id, mapBookingFile(booking));
    } catch (err) {
      console.error("traveler booking notification error", err);
    }
  }

  return { booking: mapBookingFile(booking), status: 201 };
}

/** CRM: create a draft booking itinerary and link it to an existing deal. */
export async function createBookingForCrmDeal(dealId, body = {}, options = {}) {
  const { getDealById } = await import("./deals.js");
  const { resolveDestinationSlugFromDeal } = await import("./inquiryPackage.js");
  const { findUserByReferralCode, normalizeReferralCode } = await import("./referralCodes.js");

  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const modeRaw = String(body.mode ?? "template").trim().toLowerCase();
  const mode =
    modeRaw === "scratch"
      ? "scratch"
      : modeRaw === "clone"
        ? "clone"
        : "template";

  let destinationSlug = String(body.packageSlug ?? body.destinationSlug ?? "").trim().toLowerCase();
  if (!destinationSlug) {
    destinationSlug = resolveDestinationSlugFromDeal(deal);
  }

  const travelStyle = String(deal.travelStyle ?? "").trim() || "Leisure";
  let bookingDuration = String(deal.duration ?? "").trim() || "5 - 7 Days";
  const startDate = toIsoDateOnly(deal.departureDate) ?? "";
  const travelers =
    deal.travelers != null && Number.isFinite(Number(deal.travelers)) && Number(deal.travelers) > 0
      ? Math.round(Number(deal.travelers))
      : 2;

  let days;
  let segments = [];
  let route = [];
  let tripIncludes = "";
  let tripExcludes = "";
  let tripNotes = "";
  let packagePrice;
  let cloneSource = null;

  if (mode === "clone") {
    const cloneFromBookingId = String(body.cloneFromBookingId ?? body.sourceBookingId ?? "").trim();
    if (!cloneFromBookingId) {
      return { error: "Enter a booking ID to copy an existing itinerary.", status: 400 };
    }
    cloneSource = await getBookingById(cloneFromBookingId);
    if (!cloneSource) {
      return { error: "Source booking not found.", status: 404 };
    }
    if (!destinationSlug) {
      destinationSlug = String(cloneSource.destinationSlug ?? "").trim().toLowerCase();
    }
    days = sanitizeDays(cloneSource.days);
    segments = cloneSource.segments ?? cloneSource.itineraryMeta?.segments ?? [];
    route = cloneSource.route ?? cloneSource.itineraryMeta?.route ?? [];
    tripIncludes =
      cloneSource.tripIncludes ?? cloneSource.itineraryMeta?.tripIncludes ?? "";
    tripExcludes =
      cloneSource.tripExcludes ?? cloneSource.itineraryMeta?.tripExcludes ?? "";
    tripNotes = cloneSource.tripNotes ?? cloneSource.itineraryMeta?.tripNotes ?? "";
    packagePrice =
      cloneSource.packagePrice ?? cloneSource.itineraryMeta?.packagePrice ?? undefined;
  } else {
    if (!destinationSlug) {
      return {
        error: "Pick a package / destination slug — we could not infer one from this lead.",
        status: 400,
      };
    }
    const destination = getDestinationBySlug(destinationSlug);
    if (!destination) {
      return { error: "Unknown package slug.", status: 400 };
    }
    packagePrice = destination.packagePrice;
    const templateDayCount = destination.itineraryDayCount;
    const dealDayCount =
      deal.itineraryDayCount != null && Number(deal.itineraryDayCount) > 0
        ? Math.round(Number(deal.itineraryDayCount))
        : null;
    const dayCount =
      mode === "scratch"
        ? 1
        : mode === "template"
          ? templateDayCount ?? dealDayCount ?? durationToDayCount(bookingDuration)
          : durationToDayCount(bookingDuration);
    if (mode === "template" && templateDayCount) {
      bookingDuration = durationLabelForDayCount(templateDayCount);
    }
    const built = buildItinerary(destinationSlug, dayCount, startDate || undefined);
    days = built.days;
    segments = built.segments;
    route = built.route;
    tripIncludes = built.tripIncludes;
    tripExcludes = built.tripExcludes;
    tripNotes = built.tripNotes;
  }

  const destination = getDestinationBySlug(destinationSlug);
  if (!destination) {
    return { error: "Unknown package slug.", status: 400 };
  }
  if (packagePrice === undefined) {
    packagePrice = destination.packagePrice;
  }

  const fullName = String(deal.contactName ?? "").trim() || "Traveller";
  const email = String(deal.contactEmail ?? "").trim();
  const phone = String(deal.contactPhone ?? "").trim();
  if (!email || !phone) {
    return { error: "Deal must have contact email and phone to create an itinerary.", status: 400 };
  }

  const userResult = await upsertUserFromContact({ fullName, email, phone });
  if (userResult.error) {
    return { error: userResult.error, status: userResult.status };
  }

  let walletApplyInr = Math.round(Number(body.walletApplyInr) || 0);
  if (walletApplyInr < 0) walletApplyInr = 0;
  if (walletApplyInr > 0) {
    const wallet = await getTravelerWalletSummary(userResult.user.id);
    if (wallet.error) {
      return { error: wallet.error, status: wallet.status };
    }
    const maxFromWallet = Math.floor((wallet.balancePaise ?? 0) / 100);
    if (walletApplyInr > maxFromWallet) {
      return { error: "Wallet amount exceeds traveler balance.", status: 400 };
    }
  }

  const referralInput =
    String(body.referralCode ?? body.appliedReferralCode ?? "").trim() ||
    String(deal.requirements?.appliedReferralCode ?? "").trim();
  let referralCode = "";
  let referrerUserId = "";
  if (referralInput) {
    const lookup = await findUserByReferralCode(referralInput);
    if (lookup.error) {
      return { error: lookup.error, status: lookup.status };
    }
    if (lookup.user.id === userResult.user.id) {
      return { error: "Traveler cannot use their own referral code.", status: 400 };
    }
    referralCode = normalizeReferralCode(referralInput);
    referrerUserId = lookup.user.id;
  }

  const estimatedTotal =
    packagePrice != null && Number.isFinite(Number(packagePrice))
      ? Math.round(Number(packagePrice) * travelers)
      : undefined;
  const amountDueInr =
    estimatedTotal != null && estimatedTotal > 0
      ? Math.max(0, estimatedTotal - walletApplyInr)
      : undefined;

  const itineraryMeta = sanitizeItineraryMeta(
    {
      segments,
      route,
      tripIncludes,
      tripExcludes,
      tripNotes,
      packagePrice,
      estimatedTotal,
      walletAppliedInr: walletApplyInr > 0 ? walletApplyInr : undefined,
      amountDueInr,
      referralCode: referralCode || undefined,
      referrerUserId: referrerUserId || undefined,
      ...(cloneSource ? { clonedFromBookingId: cloneSource.id } : {}),
    },
    {
      packagePrice,
      estimatedTotal,
      walletAppliedInr: walletApplyInr,
      amountDueInr,
      referralCode,
      referrerUserId,
    },
  );

  const booking = {
    id: randomUUID(),
    destinationSlug,
    destinationName: destination.inquiryName,
    travelStyle,
    duration: bookingDuration,
    startDate: startDate || null,
    travelers,
    days,
    contact: {
      fullName,
      email,
      phone,
      notes: String(deal.notes ?? "").trim(),
    },
    itineraryMeta,
    userId: userResult.user.id,
    shareToken: randomUUID(),
    finalizedAt: null,
    status: "pending",
    createdAt: new Date().toISOString(),
  };

  await saveBookingToDb(booking);

  if (walletApplyInr > 0) {
    const debit = await debitTravelerWalletForBooking({
      userId: userResult.user.id,
      bookingId: booking.id,
      amountInr: walletApplyInr,
      note: `CRM itinerary ${booking.destinationName}`,
      adminId: options.adminId ?? null,
    });
    if (debit.error) {
      return { error: debit.error, status: debit.status };
    }
  }

  const { addDealItineraryOption } = await import("./dealItineraryOptions.js");
  const optionResult = await addDealItineraryOption(dealId, booking.id, {
    packageSlug: destinationSlug,
    packageLabel: destination.inquiryName,
    itineraryDayCount: days.length,
    label: body.label,
  });
  if (optionResult.error) {
    return optionResult;
  }

  const refreshedDeal = await getDealById(dealId);

  return {
    booking: mapBookingFile(booking),
    deal: refreshedDeal,
    option: optionResult.option,
    status: 201,
  };
}

export async function getBookingById(id) {
  const pool = getPool();
  if (!pool) {
    const booking = loadBookings().find((item) => item.id === id);
    return booking ? enrichBookingMedia(mapBookingFile(booking)) : null;
  }

  const result = await pool.query(`SELECT ${BOOKING_SELECT} FROM journey_bookings WHERE id = $1`, [
    id,
  ]);

  const row = result.rows[0];
  if (!row) return null;

  return enrichBookingMedia(mapBookingRow(row));
}

export async function getBookingByShareToken(token) {
  const shareToken = String(token ?? "").trim();
  if (!shareToken) return null;

  const pool = getPool();
  if (!pool) {
    const booking = loadBookings().find((item) => item.shareToken === shareToken);
    if (!booking || !booking.finalizedAt) return null;
    return enrichBookingMedia(mapBookingFile(booking));
  }

  const result = await pool.query(
    `SELECT ${BOOKING_SELECT}
     FROM journey_bookings
     WHERE share_token = $1 AND finalized_at IS NOT NULL`,
    [shareToken],
  );

  const row = result.rows[0];
  if (!row) return null;

  return enrichBookingMedia(mapBookingRow(row));
}

export async function listBookings() {
  const pool = getPool();
  if (!pool) {
    return loadBookings()
      .map(mapBookingFile)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  const result = await pool.query(
    `SELECT ${BOOKING_SELECT}
     FROM journey_bookings
     ORDER BY created_at DESC`,
  );

  return result.rows.map(mapBookingRow);
}

const BOOKING_STATUSES = new Set(["pending", "contacted", "confirmed", "cancelled"]);

export async function updateBookingStatus(id, status) {
  const nextStatus = String(status ?? "").trim();
  if (!BOOKING_STATUSES.has(nextStatus)) {
    return { error: "Invalid status.", status: 400 };
  }

  const pool = getPool();
  if (!pool) {
    const all = loadBookings();
    const index = all.findIndex((item) => item.id === id);
    if (index === -1) {
      return { error: "Booking not found.", status: 404 };
    }
    all[index].status = nextStatus;
    writeBookings(all);
    return { booking: mapBookingFile(all[index]), status: 200 };
  }

  const result = await pool.query(
    `UPDATE journey_bookings SET status = $2
     WHERE id = $1
     RETURNING ${BOOKING_SELECT}`,
    [id, nextStatus],
  );

  const row = result.rows[0];
  if (!row) {
    return { error: "Booking not found.", status: 404 };
  }

  return { booking: mapBookingRow(row), status: 200 };
}

/** Sync traveller / trip fields from CRM deal edits without changing itinerary days. */
export async function updateBookingLeadFields(id, fields = {}) {
  const existing = await getBookingById(id);
  if (!existing) {
    return { error: "Booking not found.", status: 404 };
  }

  const contact = { ...(existing.contact ?? {}) };
  if (fields.fullName !== undefined) contact.fullName = String(fields.fullName ?? "").trim();
  if (fields.email !== undefined) contact.email = String(fields.email ?? "").trim();
  if (fields.phone !== undefined) contact.phone = String(fields.phone ?? "").trim();
  if (fields.notes !== undefined) contact.notes = String(fields.notes ?? "").trim();

  const travelers =
    fields.travelers !== undefined && fields.travelers != null
      ? Math.max(1, Math.round(Number(fields.travelers)))
      : existing.travelers;
  const startDate =
    fields.startDate !== undefined ? toIsoDateOnly(fields.startDate) : existing.startDate;
  const travelStyle =
    fields.travelStyle !== undefined
      ? String(fields.travelStyle ?? "").trim()
      : existing.travelStyle;
  const duration =
    fields.duration !== undefined ? String(fields.duration ?? "").trim() : existing.duration;
  const destinationName =
    fields.destinationName !== undefined
      ? String(fields.destinationName ?? "").trim()
      : existing.destinationName;
  const destinationSlug =
    fields.destinationSlug !== undefined
      ? String(fields.destinationSlug ?? "").trim().toLowerCase()
      : existing.destinationSlug;

  const pool = getPool();
  if (!pool) {
    const all = loadBookings();
    const index = all.findIndex((item) => item.id === id);
    if (index === -1) {
      return { error: "Booking not found.", status: 404 };
    }
    all[index] = {
      ...all[index],
      contact,
      travelers,
      startDate,
      travelStyle,
      duration,
      destinationName,
      ...(destinationSlug ? { destinationSlug } : {}),
    };
    writeBookings(all);
    return { booking: mapBookingFile(all[index]), status: 200 };
  }

  const result = await pool.query(
    `UPDATE journey_bookings
     SET contact = $2::jsonb,
         travelers = $3,
         start_date = $4,
         travel_style = $5,
         duration = $6,
         destination_name = $7,
         destination_slug = COALESCE(NULLIF($8, ''), destination_slug)
     WHERE id = $1
     RETURNING ${BOOKING_SELECT}`,
    [
      id,
      JSON.stringify(contact),
      travelers,
      startDate,
      travelStyle,
      duration,
      destinationName,
      destinationSlug ?? "",
    ],
  );

  const row = result.rows[0];
  if (!row) {
    return { error: "Booking not found.", status: 404 };
  }
  return { booking: mapBookingRow(row), status: 200 };
}

export async function updateBookingForAdmin(id, body) {
  const existing = await getBookingById(id);
  if (!existing) {
    return { error: "Booking not found.", status: 404 };
  }

  const days = body.days !== undefined ? sanitizeDays(body.days) : existing.days;
  if (!days.length) {
    return { error: "Itinerary must include at least one day.", status: 400 };
  }

  const itineraryMeta = sanitizeItineraryMeta(
    {
      ...existing.itineraryMeta,
      ...(body.itineraryMeta ?? {}),
      segments: body.segments ?? body.itineraryMeta?.segments ?? existing.itineraryMeta?.segments,
      route: body.route ?? body.itineraryMeta?.route ?? existing.itineraryMeta?.route,
      tripIncludes:
        body.tripIncludes ??
        body.itineraryMeta?.tripIncludes ??
        existing.itineraryMeta?.tripIncludes,
      tripExcludes:
        body.tripExcludes ??
        body.itineraryMeta?.tripExcludes ??
        existing.itineraryMeta?.tripExcludes,
      tripNotes:
        body.tripNotes ?? body.itineraryMeta?.tripNotes ?? existing.itineraryMeta?.tripNotes,
      packagePrice:
        body.packagePrice ??
        body.itineraryMeta?.packagePrice ??
        existing.itineraryMeta?.packagePrice,
      estimatedTotal:
        body.estimatedTotal ??
        body.itineraryMeta?.estimatedTotal ??
        existing.itineraryMeta?.estimatedTotal,
    },
    {},
  );

  const pool = getPool();
  if (!pool) {
    const all = loadBookings();
    const index = all.findIndex((item) => item.id === id);
    if (index === -1) {
      return { error: "Booking not found.", status: 404 };
    }
    all[index] = {
      ...all[index],
      days,
      itineraryMeta,
    };
    writeBookings(all);
    return { booking: mapBookingFile(all[index]), status: 200 };
  }

  const result = await pool.query(
    `UPDATE journey_bookings
     SET itinerary = $2::jsonb, itinerary_meta = $3::jsonb
     WHERE id = $1
     RETURNING ${BOOKING_SELECT}`,
    [id, JSON.stringify(days), JSON.stringify(itineraryMeta)],
  );

  return { booking: mapBookingRow(result.rows[0]), status: 200 };
}

export async function confirmSharedItinerary(shareToken, userId) {
  const token = String(shareToken ?? "").trim();
  const uid = String(userId ?? "").trim();
  if (!token || !uid) {
    return { error: "Invalid confirmation request.", status: 400 };
  }

  const booking = await getBookingByShareToken(token);
  if (!booking) {
    return { error: "Itinerary link not found or not ready yet.", status: 404 };
  }

  if (booking.userId && booking.userId !== uid) {
    return {
      error: "This itinerary was already confirmed with a different account.",
      status: 409,
    };
  }

  if (booking.status === "confirmed" && booking.userId === uid) {
    return { booking, status: 200, alreadyConfirmed: true };
  }

  if (booking.status === "cancelled") {
    return { error: "This itinerary is no longer available.", status: 410 };
  }

  const pool = getPool();
  if (!pool) {
    const all = loadBookings();
    const index = all.findIndex((item) => item.shareToken === token);
    if (index === -1) {
      return { error: "Itinerary link not found or not ready yet.", status: 404 };
    }
    all[index].userId = uid;
    all[index].status = "confirmed";
    writeBookings(all);
    const updated = mapBookingFile(all[index]);
    try {
      const { selectDealItineraryOptionByBookingId } = await import("./dealItineraryOptions.js");
      await selectDealItineraryOptionByBookingId(updated.id);
    } catch (err) {
      console.error("deal itinerary select from confirm error", err);
    }
    try {
      await createDealFromBooking(updated);
    } catch (err) {
      console.error("deal from shared confirm error", err);
    }
    return { booking: updated, status: 200 };
  }

  const result = await pool.query(
    `UPDATE journey_bookings
     SET user_id = $2,
         status = 'confirmed'
     WHERE share_token = $1 AND finalized_at IS NOT NULL
     RETURNING ${BOOKING_SELECT}`,
    [token, uid],
  );

  const row = result.rows[0];
  if (!row) {
    return { error: "Itinerary link not found or not ready yet.", status: 404 };
  }

  const updated = mapBookingRow(row);
  try {
    const { selectDealItineraryOptionByBookingId } = await import("./dealItineraryOptions.js");
    await selectDealItineraryOptionByBookingId(updated.id);
  } catch (err) {
    console.error("deal itinerary select from confirm error", err);
  }
  try {
    await createDealFromBooking(updated);
  } catch (err) {
    console.error("deal from shared confirm error", err);
  }

  return { booking: updated, status: 200 };
}

export async function finalizeBookingShare(id) {
  const existing = await getBookingById(id);
  if (!existing) {
    return { error: "Booking not found.", status: 404 };
  }

  const finalizedAt = new Date().toISOString();
  const pool = getPool();

  if (!pool) {
    const all = loadBookings();
    const index = all.findIndex((item) => item.id === id);
    if (index === -1) {
      return { error: "Booking not found.", status: 404 };
    }
    all[index].finalizedAt = finalizedAt;
    if (all[index].status === "pending") {
      all[index].status = "contacted";
    }
    writeBookings(all);
    return { booking: mapBookingFile(all[index]), status: 200 };
  }

  const result = await pool.query(
    `UPDATE journey_bookings
     SET finalized_at = $2,
         status = CASE WHEN status = 'pending' THEN 'contacted' ELSE status END
     WHERE id = $1
     RETURNING ${BOOKING_SELECT}`,
    [id, finalizedAt],
  );

  return { booking: mapBookingRow(result.rows[0]), status: 200 };
}

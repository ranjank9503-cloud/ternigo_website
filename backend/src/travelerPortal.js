import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { getDealById } from "./deals.js";
import { listPaymentsForDeal } from "./dealPayments.js";
import { getJourneyByLegacyDealId } from "./crm/journeys.js";
import { getTravellerByLegacyDealId } from "./crm/travellers.js";
import { logCrmActivity } from "./crm/crmActivities.js";
import { getTravelerPublicProfile, normalizePhoneUsername } from "./users.js";
import { isS3Configured, uploadMediaObject } from "./s3Storage.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const uploadsFile = join(dataDir, "journey-portal-uploads.json");

export const PORTAL_DOCUMENT_TYPES = [
  { id: "passport", title: "Passport · front and back", hint: "PDF or clear photos · 6 months past return" },
  { id: "pan", title: "PAN card", hint: "Needed for TCS on international trips" },
  { id: "photo", title: "Passport-size photo", hint: "White background · JPG or PNG" },
];

function loadUploadsJson() {
  if (!existsSync(uploadsFile)) return [];
  return JSON.parse(readFileSync(uploadsFile, "utf8"));
}

function saveUploadsJson(rows) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(uploadsFile, JSON.stringify(rows, null, 2));
}

function mapUploadRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    dealId: row.deal_id ?? row.dealId,
    journeyId: row.journey_id ?? row.journeyId ?? null,
    userId: row.user_id ?? row.userId,
    documentType: row.document_type ?? row.documentType,
    storageKey: row.storage_key ?? row.storageKey,
    originalFilename: row.original_filename ?? row.originalFilename ?? "",
    mimeType: row.mime_type ?? row.mimeType ?? "",
    status: row.status ?? "submitted",
    reviewerNote: row.reviewer_note ?? row.reviewerNote ?? "",
    createdAt: row.created_at?.toISOString?.() ?? row.createdAt,
    updatedAt: row.updated_at?.toISOString?.() ?? row.updatedAt,
    ocrStatus: row.ocr_status ?? row.ocrStatus ?? "",
    ocrJson: row.ocr_json ?? row.ocrJson ?? {},
  };
}

async function storePortalBinary({ dealId, buffer, mimetype, originalname }) {
  if (isS3Configured()) {
    return uploadMediaObject({
      segment: `portal/${String(dealId).slice(0, 8)}`,
      buffer,
      mimetype,
      originalname,
    });
  }
  const ext = extname(originalname || "") || (mimetype.includes("pdf") ? ".pdf" : ".jpg");
  const dir = join(dataDir, "portal-uploads", dealId);
  mkdirSync(dir, { recursive: true });
  const filename = `${randomUUID()}${ext}`;
  writeFileSync(join(dir, filename), buffer);
  return `local-portal/${dealId}/${filename}`;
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

async function userOwnsDeal(userId, deal) {
  const user = await getTravelerPublicProfile(userId);
  if (!user || !deal) return false;

  const pool = getPool();
  const sourceType = deal.sourceType ?? deal.source_type;
  const sourceId = deal.sourceId ?? deal.source_id;
  if (!sourceType || !sourceId) {
    return contactMatchesUser(
      { email: deal.contactEmail, phone: deal.contactPhone },
      user,
    );
  }

  if (!pool) return false;

  if (sourceType === "booking") {
    const r = await pool.query(`SELECT user_id, contact FROM journey_bookings WHERE id = $1`, [sourceId]);
    const row = r.rows[0];
    if (!row) return false;
    if (row.user_id === userId) return true;
    return contactMatchesUser(row.contact, user);
  }

  if (sourceType === "inquiry") {
    const r = await pool.query(`SELECT email, phone FROM journey_inquiries WHERE id = $1`, [sourceId]);
    const row = r.rows[0];
    if (!row) return false;
    const email = String(row.email ?? "").trim().toLowerCase();
    const userEmail = String(user.email ?? "").trim().toLowerCase();
    const phone = normalizePhoneUsername(row.phone ?? "");
    const userPhone = normalizePhoneUsername(user.phone ?? user.username ?? "");
    if (userEmail && email && email === userEmail) return true;
    if (userPhone && phone && phone === userPhone) return true;
  }

  return contactMatchesUser(
    { email: deal.contactEmail ?? deal.contact_email, phone: deal.contactPhone ?? deal.contact_phone },
    user,
  );
}

export async function listPortalUploadsForDeal(dealId) {
  const pool = getPool();
  if (!pool) {
    return loadUploadsJson()
      .filter((u) => u.dealId === dealId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(mapUploadRow);
  }
  const result = await pool.query(
    `SELECT * FROM journey_portal_uploads WHERE deal_id = $1 ORDER BY created_at DESC`,
    [dealId],
  );
  return result.rows.map(mapUploadRow);
}

function latestUploadByType(uploads) {
  const map = new Map();
  for (const u of uploads) {
    if (!map.has(u.documentType)) map.set(u.documentType, u);
  }
  return map;
}

function portalGateProgress(dealStatus, uploadsByType) {
  const depositDone = ["PAYMENT_PENDING", "CLOSED_WON"].includes(String(dealStatus ?? ""));
  const docSubmitted = ["passport", "pan", "photo"].every((id) => {
    const u = uploadsByType.get(id);
    return u && (u.status === "submitted" || u.status === "accepted");
  });
  const docsVerified = ["passport", "pan", "photo"].every((id) => uploadsByType.get(id)?.status === "accepted");

  return [
    { id: "deposit", label: "Deposit", state: depositDone ? "done" : "current" },
    { id: "documents", label: "Documents", state: docsVerified ? "done" : docSubmitted ? "current" : "upcoming" },
    { id: "ready", label: "Ready to travel", state: docsVerified && depositDone ? "current" : "upcoming" },
  ];
}

function publicPaymentRows(payments) {
  return payments.map((p) => ({
    id: p.id,
    amountPaise: p.amountPaise,
    currency: p.currency,
    status: p.status,
    paidAt: p.paidAt ?? null,
    receiptNumber: p.receiptNumber || null,
    paymentLinkUrl: p.status === "PENDING" ? p.paymentLinkUrl || null : null,
  }));
}

export async function getTravelerPortalDeal(userId, dealId) {
  const deal = await getDealById(dealId);
  if (!deal) return { error: "Trip not found.", status: 404 };

  const allowed = await userOwnsDeal(userId, deal);
  if (!allowed) return { error: "You do not have access to this trip.", status: 403 };

  const journey = await getJourneyByLegacyDealId(dealId);
  const payments = await listPaymentsForDeal(dealId);
  const uploads = await listPortalUploadsForDeal(dealId);
  const uploadsByType = latestUploadByType(uploads);

  const documents = PORTAL_DOCUMENT_TYPES.map((def) => {
    const latest = uploadsByType.get(def.id);
    let statusLabel = "Not uploaded";
    if (latest?.status === "submitted") statusLabel = "Submitted · under review";
    if (latest?.status === "accepted") statusLabel = "Verified";
    if (latest?.status === "rejected") statusLabel = "Re-upload needed";
    return {
      ...def,
      upload: latest
        ? {
            id: latest.id,
            status: latest.status,
            statusLabel,
            reviewerNote: latest.reviewerNote,
            originalFilename: latest.originalFilename,
            uploadedAt: latest.createdAt,
          }
        : null,
      canUpload: !latest || latest.status === "rejected",
    };
  });

  const paidPaise = payments
    .filter((p) => p.status === "PAID")
    .reduce((s, p) => s + (p.amountPaise ?? 0), 0);
  const pendingPayment = payments.find((p) => p.status === "PENDING");

  let itinerary = null;
  try {
    const { listItineraryOptionsForDeal } = await import("./dealItineraryOptions.js");
    const opts = (await listItineraryOptionsForDeal(dealId)).filter((o) => o.status !== "ARCHIVED");
    const primary = opts.find((o) => o.isPrimary) ?? opts[0];
    if (primary?.shareToken) {
      itinerary = {
        label: primary.label || primary.packageLabel || "Your itinerary",
        sharePath: `/booking/shared/${primary.shareToken}`,
        itineraryDayCount: primary.itineraryDayCount ?? null,
      };
    }
  } catch {
    itinerary = null;
  }

  let travelKit = { voucherReady: false, message: "Travel kit unlocks after ready-to-travel checks." };
  let onTrip = false;
  try {
    const { getTripOperationByDealId } = await import("./tripOperations.js");
    const op = await getTripOperationByDealId(dealId);
    onTrip = op?.status === "C5_ON_TRIP";
    const ready = Boolean(op?.voucherGeneratedAt);
    travelKit = {
      voucherReady: ready,
      voucherGeneratedAt: op?.voucherGeneratedAt ?? null,
      message: ready
        ? "Your travel kit is ready. Final vouchers may also arrive on WhatsApp."
        : "Travel kit unlocks when payments and documents are complete.",
    };
  } catch {
    // ignore
  }

  let todayCheckIn = null;
  if (journey?.id && onTrip) {
    const { getCheckInForJourneyOnDate, istCalendarDate } = await import(
      "./crm/crmJourneyDailyCheckIns.js"
    );
    todayCheckIn = await getCheckInForJourneyOnDate(journey.id, istCalendarDate());
  }

  return {
    portal: {
      dealId,
      dealNumber: deal.dealNumber ?? null,
      dealStatus: deal.status,
      destinationLabel: deal.destinationLabel ?? journey?.destinationLabel ?? "Your trip",
      journeyId: journey?.id ?? null,
      journeyNumber: journey?.journeyNumber ?? null,
      departureDate: journey?.departureDate ?? deal.departureDate ?? null,
      returnDate: journey?.returnDate ?? null,
      progress: portalGateProgress(deal.status, uploadsByType),
      payments: publicPaymentRows(payments),
      paidPaise,
      pendingPaymentLink: pendingPayment?.paymentLinkUrl ?? null,
      documents,
      itinerary,
      travelKit,
      onTrip,
      todayCheckIn: todayCheckIn
        ? {
            mood: todayCheckIn.mood,
            note: todayCheckIn.note,
            needsHelp: todayCheckIn.needsHelp,
            checkInDate: todayCheckIn.checkInDate,
          }
        : null,
    },
    status: 200,
  };
}

export async function submitTravelerDailyCheckIn(userId, dealId, payload = {}) {
  const deal = await getDealById(dealId);
  if (!deal) return { error: "Trip not found.", status: 404 };
  const allowed = await userOwnsDeal(userId, deal);
  if (!allowed) return { error: "You do not have access to this trip.", status: 403 };

  const { getTripOperationByDealId } = await import("./tripOperations.js");
  const op = await getTripOperationByDealId(dealId);
  if (op?.status !== "C5_ON_TRIP") {
    return { error: "Daily check-in opens once your trip has started.", status: 403 };
  }

  const journey = await getJourneyByLegacyDealId(dealId);
  if (!journey?.id) return { error: "Journey not linked.", status: 400 };

  const { upsertJourneyDailyCheckIn, istCalendarDate } = await import(
    "./crm/crmJourneyDailyCheckIns.js"
  );
  const mood = String(payload.mood ?? "ok");
  const note = String(payload.note ?? "");
  const needsHelp = Boolean(payload.needsHelp);

  const saved = await upsertJourneyDailyCheckIn({
    journeyId: journey.id,
    dealId,
    userId,
    mood,
    note,
    needsHelp,
    checkInDate: istCalendarDate(),
  });
  if (saved.error) return saved;

  void (async () => {
    try {
      const traveller = await getTravellerByLegacyDealId(dealId);
      if (!traveller?.id) return;
      await logCrmActivity({
        travellerId: traveller.id,
        journeyId: journey.id,
        channel: "portal",
        direction: "inbound",
        outcome: saved.checkIn?.needsHelp ? "needs_help" : "check_in",
        note: note.trim() || `Daily check-in (${mood})`,
        authorId: "traveller",
        automated: false,
      });
      if (saved.checkIn?.needsHelp) {
        const { createCrmTask } = await import("./crm/crmTasks.js");
        const label = journey.destinationLabel || deal.destinationLabel || "Trip";
        await createCrmTask(
          {
            taskType: "Ops",
            title: `On-trip help — ${label}`,
            description: note.trim() || "Traveller flagged needs help on daily check-in.",
            ownerId: String(journey.ownerId ?? traveller.ownerId ?? "").trim(),
            travellerId: traveller.id,
            journeyId: journey.id,
            priority: "high",
            channel: "whatsapp",
            dueAt: new Date().toISOString(),
          },
          "system",
        );
      }
    } catch (err) {
      console.error("daily check-in activity error", err);
    }
  })();

  return { checkIn: saved.checkIn, status: 200 };
}

export async function createTravelerPortalUpload(userId, dealId, documentType, file) {
  const docId = String(documentType ?? "").trim().toLowerCase();
  if (!PORTAL_DOCUMENT_TYPES.some((d) => d.id === docId)) {
    return { error: "Unknown document type.", status: 400 };
  }
  if (!file?.buffer?.length) {
    return { error: "File is required.", status: 400 };
  }

  const deal = await getDealById(dealId);
  if (!deal) return { error: "Trip not found.", status: 404 };
  const allowed = await userOwnsDeal(userId, deal);
  if (!allowed) return { error: "You do not have access to this trip.", status: 403 };

  const portalAllowed = ["PAYMENT_PENDING", "CLOSED_WON", "PROPOSAL_SENT"].includes(String(deal.status ?? ""));
  if (!portalAllowed) {
    return {
      error: "Document uploads unlock after your quote is accepted.",
      status: 403,
    };
  }

  const existing = await listPortalUploadsForDeal(dealId);
  const latest = existing.find((u) => u.documentType === docId);
  if (latest && latest.status !== "rejected" && latest.userId === userId) {
    return {
      error: "This document is already on file. Wait for review or contact your expert.",
      status: 409,
    };
  }

  let storageKey;
  try {
    storageKey = await storePortalBinary({
      dealId,
      buffer: file.buffer,
      mimetype: file.mimetype,
      originalname: file.originalname,
    });
  } catch (err) {
    console.error("portal upload store error", err);
    return { error: "Could not store file.", status: 500 };
  }

  const id = randomUUID();
  const now = new Date().toISOString();
  const journey = await getJourneyByLegacyDealId(dealId);

  const record = {
    id,
    dealId,
    journeyId: journey?.id ?? null,
    userId,
    documentType: docId,
    storageKey,
    originalFilename: String(file.originalname ?? "").slice(0, 240),
    mimeType: String(file.mimetype ?? ""),
    status: "submitted",
    reviewerNote: "",
    ocrStatus: "pending",
    ocrJson: {},
    createdAt: now,
    updatedAt: now,
  };

  const pool = getPool();
  if (!pool) {
    const all = loadUploadsJson();
    all.push(record);
    saveUploadsJson(all);
  } else {
    await pool.query(
      `INSERT INTO journey_portal_uploads (
        id, deal_id, journey_id, user_id, document_type,
        storage_key, original_filename, mime_type, status, ocr_status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'submitted','pending')`,
      [
        id,
        dealId,
        journey?.id ?? null,
        userId,
        docId,
        storageKey,
        record.originalFilename,
        record.mimeType,
      ],
    );
  }

  void (async () => {
    try {
      const { extractPortalDocumentOcr } = await import("./crm/portalDocumentOcr.js");
      const ocr = await extractPortalDocumentOcr(docId, file);
      record.ocrStatus = ocr.status ?? "skipped";
      record.ocrJson = { ...(ocr.data ?? {}), source: ocr.source, warning: ocr.warning };
      if (pool) {
        await pool.query(
          `UPDATE journey_portal_uploads
           SET ocr_status = $2, ocr_json = $3::jsonb, updated_at = NOW()
           WHERE id = $1`,
          [id, record.ocrStatus, JSON.stringify(record.ocrJson)],
        );
      } else {
        const all = loadUploadsJson();
        const idx = all.findIndex((u) => u.id === id);
        if (idx >= 0) {
          all[idx] = { ...all[idx], ocrStatus: record.ocrStatus, ocrJson: record.ocrJson };
          saveUploadsJson(all);
        }
      }
    } catch (ocrErr) {
      console.error("portal upload ocr error", ocrErr);
    }
  })();

  void (async () => {
    try {
      const traveller = await getTravellerByLegacyDealId(dealId);
      if (!traveller?.id) return;
      const def = PORTAL_DOCUMENT_TYPES.find((d) => d.id === docId);
      await logCrmActivity({
        travellerId: traveller.id,
        journeyId: journey?.id ?? null,
        channel: "portal",
        direction: "inbound",
        outcome: "document_upload",
        note: `L5: ${def?.title ?? docId} uploaded (${record.originalFilename})`,
        authorId: "traveller",
        automated: false,
      });
      const { runE1PortalDocumentUploaded } = await import("./crm/crmAutomationJourney.js");
      await runE1PortalDocumentUploaded({ dealId, documentType: docId });
      const { runAutomation } = await import("./crm/crmAutomationEngine.js");
      await runAutomation("E1", {
        triggerKind: "event",
        idempotencyKey: `E1:${id}`,
        ctx: { dealId, documentType: docId, uploadId: id },
      });
    } catch (err) {
      console.error("portal upload activity log error", err);
    }
  })();

  return { upload: mapUploadRow(record), status: 201 };
}

export async function patchTravelerPortalUpload(uploadId, { status, reviewerNote = "" }) {
  const nextStatus = String(status ?? "").trim().toLowerCase();
  if (!["accepted", "rejected"].includes(nextStatus)) {
    return { error: "status must be accepted or rejected.", status: 400 };
  }

  const pool = getPool();
  const note = String(reviewerNote ?? "").slice(0, 2000);
  const now = new Date().toISOString();

  if (!pool) {
    const all = loadUploadsJson();
    const idx = all.findIndex((u) => u.id === uploadId);
    if (idx < 0) return { error: "Upload not found.", status: 404 };
    all[idx] = {
      ...all[idx],
      status: nextStatus,
      reviewerNote: note,
      updatedAt: now,
    };
    saveUploadsJson(all);
    return { upload: mapUploadRow(all[idx]) };
  }

  const result = await pool.query(
    `UPDATE journey_portal_uploads
     SET status = $2, reviewer_note = $3, updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [uploadId, nextStatus, note],
  );
  if (!result.rows[0]) return { error: "Upload not found.", status: 404 };
  return { upload: mapUploadRow(result.rows[0]) };
}
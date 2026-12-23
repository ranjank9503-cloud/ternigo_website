import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  actionRequiresReason,
  CRM_REQUEST_STATUSES,
  getAllowedActions,
  INVALID_REASONS,
  LOST_REASONS,
  TERMINAL_STATUSES,
  validateAction,
} from "./crmRequestWorkflow.js";
import { getPool } from "./db.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const requestsFile = join(dataDir, "crm-requests.json");
const eventsFile = join(dataDir, "crm-request-events.json");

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
    requestNumber: row.request_number,
    sourceType: row.source_type,
    sourceId: row.source_id,
    bookingId: row.booking_id,
    status: row.status,
    contactName: row.contact_name ?? "",
    contactEmail: row.contact_email ?? "",
    contactPhone: row.contact_phone ?? "",
    destinationLabel: row.destination_label ?? "",
    travelStyle: row.travel_style ?? "",
    duration: row.duration ?? "",
    travelers: row.travelers ?? null,
    startDate: row.start_date ? String(row.start_date).slice(0, 10) : null,
    assignedTo: row.assigned_to ?? "",
    requirements: row.requirements ?? {},
    closureReason: row.closure_reason ?? "",
    notes: row.notes ?? "",
    nextFollowUpAt: row.next_follow_up_at ? row.next_follow_up_at.toISOString() : null,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    statusChangedAt: row.status_changed_at.toISOString(),
  };
}

function mapFileRecord(record) {
  return { ...record };
}

async function nextRequestNumberDb(pool) {
  const result = await pool.query(
    `SELECT COALESCE(MAX(request_number), 0) + 1 AS n FROM crm_requests`,
  );
  return Number(result.rows[0]?.n ?? 1);
}

function nextRequestNumberFile(all) {
  const max = all.reduce((m, r) => Math.max(m, Number(r.requestNumber) || 0), 0);
  return max + 1;
}

async function insertEventDb(pool, event) {
  await pool.query(
    `INSERT INTO crm_request_events (
       id, request_id, event_type, from_status, to_status, action, message, metadata, created_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)`,
    [
      event.id,
      event.requestId,
      event.eventType,
      event.fromStatus,
      event.toStatus,
      event.action,
      event.message,
      JSON.stringify(event.metadata ?? {}),
      event.createdAt,
    ],
  );
}

function insertEventFile(event) {
  const all = loadJson(eventsFile, []);
  all.push(event);
  saveJson(eventsFile, all);
}

export async function syncCrmRequestsFromLegacy() {
  const pool = getPool();
  const { listJourneyInquiries } = await import("./journeyInquiries.js");
  const { listBookings } = await import("./bookings.js");
  const [inquiries, bookings] = await Promise.all([listJourneyInquiries(), listBookings()]);

  for (const inquiry of inquiries) {
    await ensureCrmRequestFromInquiry(inquiry, pool);
  }
  for (const booking of bookings) {
    await ensureCrmRequestFromBooking(booking, pool);
  }
}

async function ensureCrmRequestFromInquiry(inquiry, pool) {
  const payload = {
    sourceType: "inquiry",
    sourceId: inquiry.id,
    bookingId: null,
    status: "fresh",
    contactName: inquiry.fullName,
    contactEmail: inquiry.email,
    contactPhone: inquiry.phone,
    destinationLabel: inquiry.destination,
    travelStyle: inquiry.travelStyle,
    duration: inquiry.duration,
    travelers: null,
    startDate: null,
    notes: inquiry.notes,
    createdAt: inquiry.createdAt,
  };
  await upsertBySource(payload, pool);
}

async function ensureCrmRequestFromBooking(booking, pool) {
  const payload = {
    sourceType: "booking",
    sourceId: booking.id,
    bookingId: booking.id,
    status: mapBookingStatusToCrm(booking.status),
    contactName: booking.contact?.fullName ?? "",
    contactEmail: booking.contact?.email ?? "",
    contactPhone: booking.contact?.phone ?? "",
    destinationLabel: booking.destinationName,
    travelStyle: booking.travelStyle,
    duration: booking.duration,
    travelers: booking.travelers,
    startDate: booking.startDate,
    notes: booking.contact?.notes ?? "",
    createdAt: booking.createdAt,
  };
  await upsertBySource(payload, pool);
}

function mapBookingStatusToCrm(bookingStatus) {
  switch (String(bookingStatus ?? "").toLowerCase()) {
    case "confirmed":
      return "payment_complete";
    case "contacted":
      return "follow_up";
    case "cancelled":
      return "trip_cancelled";
    default:
      return "itinerary_sent";
  }
}

async function upsertBySource(payload, pool) {
  if (pool) {
    const existing = await pool.query(
      `SELECT id FROM crm_requests WHERE source_type = $1 AND source_id = $2`,
      [payload.sourceType, payload.sourceId],
    );
    if (existing.rows.length > 0) {
      return existing.rows[0].id;
    }

    const requestNumber = await nextRequestNumberDb(pool);
    const id = randomUUID();
    const now = new Date();
    const createdAt = payload.createdAt ? new Date(payload.createdAt) : now;

    await pool.query(
      `INSERT INTO crm_requests (
         id, request_number, source_type, source_id, booking_id, status,
         contact_name, contact_email, contact_phone, destination_label,
         travel_style, duration, travelers, start_date, notes,
         created_at, updated_at, status_changed_at
       ) VALUES (
         $1, $2, $3, $4, $5, $6,
         $7, $8, $9, $10,
         $11, $12, $13, $14, $15,
         $16, $17, $18
       )`,
      [
        id,
        requestNumber,
        payload.sourceType,
        payload.sourceId,
        payload.bookingId,
        payload.status,
        payload.contactName,
        payload.contactEmail,
        payload.contactPhone,
        payload.destinationLabel,
        payload.travelStyle,
        payload.duration,
        payload.travelers,
        payload.startDate,
        payload.notes,
        createdAt,
        now,
        createdAt,
      ],
    );

    await insertEventDb(pool, {
      id: randomUUID(),
      requestId: id,
      eventType: "created",
      fromStatus: null,
      toStatus: payload.status,
      action: null,
      message: `Request imported from ${payload.sourceType}.`,
      metadata: { sourceType: payload.sourceType, sourceId: payload.sourceId },
      createdAt: now.toISOString(),
    });
    return id;
  }

  const all = loadJson(requestsFile, []);
  if (all.some((r) => r.sourceType === payload.sourceType && r.sourceId === payload.sourceId)) {
    return null;
  }

  const now = new Date().toISOString();
  const createdAt = payload.createdAt ?? now;
  const record = {
    id: randomUUID(),
    requestNumber: nextRequestNumberFile(all),
    sourceType: payload.sourceType,
    sourceId: payload.sourceId,
    bookingId: payload.bookingId,
    status: payload.status,
    contactName: payload.contactName,
    contactEmail: payload.contactEmail,
    contactPhone: payload.contactPhone,
    destinationLabel: payload.destinationLabel,
    travelStyle: payload.travelStyle,
    duration: payload.duration,
    travelers: payload.travelers,
    startDate: payload.startDate,
    assignedTo: "",
    requirements: {},
    closureReason: "",
    notes: payload.notes ?? "",
    nextFollowUpAt: null,
    createdAt,
    updatedAt: now,
    statusChangedAt: createdAt,
  };
  all.push(record);
  saveJson(requestsFile, all);
  insertEventFile({
    id: randomUUID(),
    requestId: record.id,
    eventType: "created",
    fromStatus: null,
    toStatus: record.status,
    action: null,
    message: `Request imported from ${payload.sourceType}.`,
    metadata: { sourceType: payload.sourceType, sourceId: payload.sourceId },
    createdAt: now,
  });
  return record.id;
}

export async function createCrmRequestFromInquiry(inquiry) {
  const pool = getPool();
  return ensureCrmRequestFromInquiry(inquiry, pool);
}

export async function createCrmRequestFromBooking(booking) {
  const pool = getPool();
  return ensureCrmRequestFromBooking(booking, pool);
}

export async function listCrmRequests(filters = {}) {
  await syncCrmRequestsFromLegacy();

  const status = String(filters.status ?? "").trim();
  const q = String(filters.q ?? "").trim().toLowerCase();
  const pool = getPool();

  if (!pool) {
    let rows = loadJson(requestsFile, []);
    if (status) rows = rows.filter((r) => r.status === status);
    if (q) {
      rows = rows.filter((r) => {
        const hay = [
          r.contactName,
          r.contactEmail,
          r.contactPhone,
          r.destinationLabel,
          String(r.requestNumber),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });
    }
    return rows
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(mapFileRecord);
  }

  const clauses = [];
  const params = [];
  if (status) {
    params.push(status);
    clauses.push(`status = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    const p = `$${params.length}`;
    clauses.push(
      `(contact_name ILIKE ${p} OR contact_email ILIKE ${p} OR contact_phone ILIKE ${p} OR destination_label ILIKE ${p} OR request_number::text ILIKE ${p})`,
    );
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

  const result = await pool.query(
    `SELECT * FROM crm_requests ${where} ORDER BY created_at DESC`,
    params,
  );
  return result.rows.map(mapRow);
}

export async function getCrmRequestById(id) {
  const pool = getPool();
  if (!pool) {
    const record = loadJson(requestsFile, []).find((r) => r.id === id);
    return record ? mapFileRecord(record) : null;
  }
  const result = await pool.query(`SELECT * FROM crm_requests WHERE id = $1`, [id]);
  if (!result.rows.length) return null;
  return mapRow(result.rows[0]);
}

export async function listCrmRequestEvents(requestId) {
  const pool = getPool();
  if (!pool) {
    return loadJson(eventsFile, [])
      .filter((e) => e.requestId === requestId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  const result = await pool.query(
    `SELECT id, request_id, event_type, from_status, to_status, action, message, metadata, created_at
     FROM crm_request_events
     WHERE request_id = $1
     ORDER BY created_at DESC`,
    [requestId],
  );

  return result.rows.map((row) => ({
    id: row.id,
    requestId: row.request_id,
    eventType: row.event_type,
    fromStatus: row.from_status,
    toStatus: row.to_status,
    action: row.action,
    message: row.message ?? "",
    metadata: row.metadata ?? {},
    createdAt: row.created_at.toISOString(),
  }));
}

export async function getCrmRequestDetail(id) {
  const request = await getCrmRequestById(id);
  if (!request) return null;
  const events = await listCrmRequestEvents(id);
  const allowedActions = getAllowedActions(request.status);
  return { request, events, allowedActions };
}

function validateClosureReason(action, reason) {
  const r = String(reason ?? "").trim();
  if (!actionRequiresReason(action)) return { closureReason: "" };
  if (!r) {
    return { error: "A reason is required for this action.", status: 400 };
  }
  const allowed =
    action === "mark_invalid"
      ? INVALID_REASONS
      : action === "mark_lost"
        ? LOST_REASONS
        : [];
  if (!allowed.includes(r)) {
    return { error: "Invalid closure reason.", status: 400 };
  }
  return { closureReason: r };
}

export async function applyCrmRequestAction(id, body) {
  const action = String(body.action ?? "").trim();
  const message = String(body.message ?? "").trim();
  const nextFollowUpAt = body.nextFollowUpAt ? String(body.nextFollowUpAt).trim() : null;
  const requirements = body.requirements;

  const request = await getCrmRequestById(id);
  if (!request) {
    return { error: "Request not found.", status: 404 };
  }
  if (TERMINAL_STATUSES.has(request.status) && action !== "reopen") {
    return { error: "This request is closed.", status: 400 };
  }

  const transition = validateAction(request.status, action);
  if (transition.error) {
    return transition;
  }

  const reasonResult = validateClosureReason(action, body.closureReason);
  if (reasonResult.error) {
    return reasonResult;
  }

  if (action === "take_requirement" && requirements !== undefined) {
    if (typeof requirements !== "object" || requirements === null || Array.isArray(requirements)) {
      return { error: "Requirements must be an object.", status: 400 };
    }
  }

  const pool = getPool();
  const now = new Date();
  const toStatus = transition.toStatus;
  const closureReason =
    reasonResult.closureReason || (action === "mark_invalid" || action === "mark_lost" ? "" : request.closureReason);

  if (!pool) {
    const all = loadJson(requestsFile, []);
    const index = all.findIndex((r) => r.id === id);
    if (index < 0) {
      return { error: "Request not found.", status: 404 };
    }
    const current = all[index];
    const updated = {
      ...current,
      status: toStatus,
      closureReason: closureReason || current.closureReason,
      notes: message ? `${current.notes ? `${current.notes}\n` : ""}${message}` : current.notes,
      requirements:
        action === "take_requirement" && requirements !== undefined
          ? requirements
          : current.requirements,
      nextFollowUpAt:
        action === "follow_up" && nextFollowUpAt ? nextFollowUpAt : current.nextFollowUpAt,
      updatedAt: now.toISOString(),
      statusChangedAt: now.toISOString(),
    };
    all[index] = updated;
    saveJson(requestsFile, all);
    insertEventFile({
      id: randomUUID(),
      requestId: id,
      eventType: "status_change",
      fromStatus: current.status,
      toStatus,
      action,
      message: message || `Status updated to ${toStatus}.`,
      metadata: {
        closureReason: closureReason || undefined,
        nextFollowUpAt: updated.nextFollowUpAt || undefined,
      },
      createdAt: now.toISOString(),
    });
    return {
      request: mapFileRecord(updated),
      events: await listCrmRequestEvents(id),
      allowedActions: getAllowedActions(updated.status),
    };
  }

  const sets = [
    "status = $2",
    "updated_at = $3",
    "status_changed_at = $3",
    "closure_reason = $4",
  ];
  const params = [id, toStatus, now, closureReason || request.closureReason];
  let paramIndex = 5;

  if (message) {
    sets.push(`notes = CASE WHEN notes = '' THEN $${paramIndex} ELSE notes || E'\\n' || $${paramIndex} END`);
    params.push(message);
    paramIndex += 1;
  }
  if (action === "take_requirement" && requirements !== undefined) {
    sets.push(`requirements = $${paramIndex}::jsonb`);
    params.push(JSON.stringify(requirements));
    paramIndex += 1;
  }
  if (action === "follow_up" && nextFollowUpAt) {
    sets.push(`next_follow_up_at = $${paramIndex}`);
    params.push(nextFollowUpAt);
    paramIndex += 1;
  }

  await pool.query(`UPDATE crm_requests SET ${sets.join(", ")} WHERE id = $1`, params);

  await insertEventDb(pool, {
    id: randomUUID(),
    requestId: id,
    eventType: "status_change",
    fromStatus: request.status,
    toStatus,
    action,
    message: message || `Status updated to ${toStatus}.`,
    metadata: {
      closureReason: closureReason || undefined,
      nextFollowUpAt: nextFollowUpAt || undefined,
    },
    createdAt: now.toISOString(),
  });

  return getCrmRequestDetail(id);
}

export async function patchCrmRequest(id, body) {
  const request = await getCrmRequestById(id);
  if (!request) {
    return { error: "Request not found.", status: 404 };
  }

  const assignedTo = body.assignedTo !== undefined ? String(body.assignedTo).trim() : undefined;
  const notes = body.notes !== undefined ? String(body.notes).trim() : undefined;

  const pool = getPool();
  const now = new Date();

  if (!pool) {
    const all = loadJson(requestsFile, []);
    const index = all.findIndex((r) => r.id === id);
    if (index < 0) {
      return { error: "Request not found.", status: 404 };
    }
    const updated = {
      ...all[index],
      ...(assignedTo !== undefined ? { assignedTo } : {}),
      ...(notes !== undefined ? { notes } : {}),
      updatedAt: now.toISOString(),
    };
    all[index] = updated;
    saveJson(requestsFile, all);
    return { request: mapFileRecord(updated) };
  }

  const sets = ["updated_at = $2"];
  const params = [id, now];
  let i = 3;
  if (assignedTo !== undefined) {
    sets.push(`assigned_to = $${i}`);
    params.push(assignedTo);
    i += 1;
  }
  if (notes !== undefined) {
    sets.push(`notes = $${i}`);
    params.push(notes);
    i += 1;
  }

  await pool.query(`UPDATE crm_requests SET ${sets.join(", ")} WHERE id = $1`, params);
  const updated = await getCrmRequestById(id);
  return { request: updated };
}

export function getCrmWorkflowMeta() {
  return {
    statuses: CRM_REQUEST_STATUSES,
    invalidReasons: INVALID_REASONS,
    lostReasons: LOST_REASONS,
  };
}

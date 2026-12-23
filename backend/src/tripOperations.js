import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { getDealById } from "./deals.js";
import {
  TRIP_OPERATION_STATUSES,
  getAllowedTripTransitions,
  validateTripTransition,
  isTerminalTripStatus,
} from "./tripOperationStateMachine.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const opsFile = join(dataDir, "trip-operations.json");
const opEventsFile = join(dataDir, "trip-operation-events.json");

function loadJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf8"));
}

function saveJson(path, data) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2));
}

function mapOpRow(row) {
  return {
    id: row.id,
    opNumber: row.op_number ?? row.opNumber,
    dealId: row.deal_id ?? row.dealId,
    bookingId: row.booking_id ?? row.bookingId ?? null,
    status: row.status,
    assignedOps: row.assigned_ops ?? row.assignedOps ?? "",
    contactName: row.contact_name ?? row.contactName ?? "",
    destinationLabel: row.destination_label ?? row.destinationLabel ?? "",
    departureDate: row.departure_date
      ? String(row.departure_date).slice(0, 10)
      : row.departureDate ?? null,
    travelers: row.travelers ?? null,
    handoverNotes: row.handover_notes ?? row.handoverNotes ?? "",
    opsPipelineStatus: row.ops_pipeline_status ?? row.opsPipelineStatus ?? "ITINERARY_ACCEPTED",
    tokenPaidPaise: row.token_paid_paise ?? row.tokenPaidPaise ?? 0,
    totalSellingPaise: row.total_selling_paise ?? row.totalSellingPaise ?? 0,
    bookingConfirmedAt: row.booking_confirmed_at
      ? row.booking_confirmed_at.toISOString()
      : row.bookingConfirmedAt ?? null,
    voucherGeneratedAt: row.voucher_generated_at
      ? row.voucher_generated_at.toISOString()
      : row.voucherGeneratedAt ?? null,
    opsPipelineChangedAt: row.ops_pipeline_changed_at
      ? row.ops_pipeline_changed_at.toISOString()
      : row.opsPipelineChangedAt ?? null,
    createdAt: row.created_at.toISOString?.() ?? row.createdAt,
    updatedAt: row.updated_at.toISOString?.() ?? row.updatedAt,
    statusChangedAt: row.status_changed_at.toISOString?.() ?? row.statusChangedAt,
  };
}

async function nextOpNumber(pool) {
  if (!pool) {
    const all = loadJson(opsFile, []);
    return all.reduce((m, r) => Math.max(m, Number(r.opNumber) || 0), 0) + 1;
  }
  const result = await pool.query(`SELECT COALESCE(MAX(op_number), 0) + 1 AS n FROM trip_operations`);
  return Number(result.rows[0]?.n ?? 1);
}

export async function insertOpEvent(pool, event) {
  if (!pool) {
    const all = loadJson(opEventsFile, []);
    all.push(event);
    saveJson(opEventsFile, all);
    return;
  }
  await pool.query(
    `INSERT INTO trip_operation_events (
       id, trip_operation_id, event_type, from_status, to_status, message, metadata, created_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8)`,
    [
      event.id,
      event.tripOperationId,
      event.eventType,
      event.fromStatus,
      event.toStatus,
      event.message,
      JSON.stringify(event.metadata ?? {}),
      event.createdAt,
    ],
  );
}

export async function getTripOperationByDealId(dealId) {
  const pool = getPool();
  if (!pool) {
    const row = loadJson(opsFile, []).find((o) => o.dealId === dealId);
    return row ? mapOpRow(row) : null;
  }
  const result = await pool.query(`SELECT * FROM trip_operations WHERE deal_id = $1 LIMIT 1`, [
    dealId,
  ]);
  return result.rows[0] ? mapOpRow(result.rows[0]) : null;
}

export async function getTripOperationById(id) {
  const pool = getPool();
  if (!pool) {
    const row = loadJson(opsFile, []).find((o) => o.id === id);
    return row ? mapOpRow(row) : null;
  }
  const result = await pool.query(`SELECT * FROM trip_operations WHERE id = $1`, [id]);
  return result.rows[0] ? mapOpRow(result.rows[0]) : null;
}

export async function listTripOperations(filters = {}) {
  const status = String(filters.status ?? "").trim();
  const pool = getPool();

  if (!pool) {
    let rows = loadJson(opsFile, []);
    if (status) rows = rows.filter((r) => r.status === status);
    return rows
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(mapOpRow);
  }

  const params = [];
  let where = "";
  if (status) {
    params.push(status);
    where = `WHERE status = $1`;
  }
  const result = await pool.query(
    `SELECT * FROM trip_operations ${where} ORDER BY created_at DESC`,
    params,
  );
  return result.rows.map(mapOpRow);
}

export async function handoverDealToTripOperations(dealId, metadata = {}) {
  const existing = await getTripOperationByDealId(dealId);
  if (existing) {
    if (metadata.paymentId) {
      const { resolveTokenContextFromPayment } = await import("./dealPayments.js");
      const { applySalesTokenPayment } = await import("./opsPipeline.js");
      const ctx = await resolveTokenContextFromPayment(dealId, metadata.paymentId);
      if (ctx && (existing.tokenPaidPaise ?? 0) < ctx.tokenPaidPaise) {
        await applySalesTokenPayment(existing.id, {
          amountPaise: ctx.tokenPaidPaise,
          totalSellingPaise: ctx.totalSellingPaise,
          paymentMethod: "payment_gateway",
          note: "Token synced from Request management.",
        });
      }
    }
    return { tripOperation: await getTripOperationByDealId(dealId), created: false };
  }

  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const pool = getPool();
  const id = randomUUID();
  const now = new Date().toISOString();
  const opNumber = await nextOpNumber(pool);
  const op = {
    id,
    opNumber,
    dealId,
    bookingId: deal.bookingId,
    status: "C1_HANDOVER",
    assignedOps: "",
    contactName: deal.contactName,
    destinationLabel: deal.destinationLabel,
    departureDate: deal.departureDate,
    travelers: deal.travelers,
    handoverNotes: String(metadata.handoverNotes ?? "").trim(),
    opsPipelineStatus: "ITINERARY_ACCEPTED",
    tokenPaidPaise: 0,
    totalSellingPaise: 0,
    createdAt: now,
    updatedAt: now,
    statusChangedAt: now,
  };

  if (!pool) {
    const all = loadJson(opsFile, []);
    all.push(op);
    saveJson(opsFile, all);
  } else {
    await pool.query(
      `INSERT INTO trip_operations (
         id, op_number, deal_id, booking_id, status, assigned_ops,
         contact_name, destination_label, departure_date, travelers,
         handover_notes, ops_pipeline_status, token_paid_paise, total_selling_paise,
         created_at, updated_at, status_changed_at, ops_pipeline_changed_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'ITINERARY_ACCEPTED',0,0,$12,$13,$14,$12)`,
      [
        id,
        opNumber,
        dealId,
        deal.bookingId,
        "C1_HANDOVER",
        "",
        deal.contactName,
        deal.destinationLabel,
        deal.departureDate,
        deal.travelers,
        op.handoverNotes,
        now,
        now,
        now,
      ],
    );
  }

  const { bootstrapOpsPipeline, applySalesTokenPayment } = await import("./opsPipeline.js");
  const { resolveTokenContextFromPayment } = await import("./dealPayments.js");
  let tokenApplied = false;
  if (metadata.paymentId) {
    const ctx = await resolveTokenContextFromPayment(dealId, metadata.paymentId);
    if (ctx) {
      await applySalesTokenPayment(id, {
        amountPaise: ctx.tokenPaidPaise,
        totalSellingPaise: ctx.totalSellingPaise,
        paymentMethod: "payment_gateway",
        note: "Token collected in Request management.",
      });
      tokenApplied = true;
    }
  }
  if (!tokenApplied) {
    await bootstrapOpsPipeline(id);
  }

  await insertOpEvent(pool, {
    id: randomUUID(),
    tripOperationId: id,
    eventType: "handover",
    fromStatus: null,
    toStatus: "C1_HANDOVER",
    message: "Sales handover — trip operations created.",
    metadata,
    createdAt: now,
  });

  void (async () => {
    try {
      const { syncJourneyLifecycleForDeal } = await import("./crm/crmJourneyState.js");
      await syncJourneyLifecycleForDeal(dealId);
      const { ensurePaymentScheduleForTripOp } = await import("./crm/crmPaymentSchedule.js");
      await ensurePaymentScheduleForTripOp(id);
    } catch (err) {
      console.error("journey handover sync error", err);
    }
  })();

  return { tripOperation: mapOpRow(await getTripOperationByDealId(dealId)), created: true };
}

export async function getTripOperationDetail(id) {
  const op = await getTripOperationById(id);
  if (!op) return null;
  const pool = getPool();
  let events = [];
  if (!pool) {
    events = loadJson(opEventsFile, [])
      .filter((e) => e.tripOperationId === id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } else {
    const result = await pool.query(
      `SELECT * FROM trip_operation_events WHERE trip_operation_id = $1 ORDER BY created_at DESC`,
      [id],
    );
    events = result.rows.map((row) => ({
      id: row.id,
      tripOperationId: row.trip_operation_id,
      eventType: row.event_type,
      fromStatus: row.from_status,
      toStatus: row.to_status,
      message: row.message,
      metadata: row.metadata ?? {},
      createdAt: row.created_at.toISOString(),
    }));
  }
  const { getOpsPipelineContext } = await import("./opsPipeline.js");
  const ops = await getOpsPipelineContext(id);
  return {
    tripOperation: op,
    events,
    allowedTransitions: getAllowedTripTransitions(op.status),
    ops,
  };
}

export async function patchTripOperationOpsFields(id, patch) {
  const pool = getPool();
  const now = new Date().toISOString();
  if (!pool) {
    const all = loadJson(opsFile, []);
    const idx = all.findIndex((o) => o.id === id);
    if (idx < 0) return null;
    all[idx] = { ...all[idx], ...patch, updatedAt: now };
    saveJson(opsFile, all);
    return mapOpRow(all[idx]);
  }
  const sets = ["updated_at = $2"];
  const params = [id, now];
  let i = 3;
  const fields = {
    opsPipelineStatus: "ops_pipeline_status",
    tokenPaidPaise: "token_paid_paise",
    totalSellingPaise: "total_selling_paise",
    bookingConfirmedAt: "booking_confirmed_at",
    voucherGeneratedAt: "voucher_generated_at",
  };
  for (const [key, col] of Object.entries(fields)) {
    if (patch[key] !== undefined) {
      sets.push(`${col} = $${i}`);
      params.push(patch[key]);
      i += 1;
    }
  }
  if (patch.opsPipelineStatus) {
    sets.push(`ops_pipeline_changed_at = $2`);
  }
  await pool.query(`UPDATE trip_operations SET ${sets.join(", ")} WHERE id = $1`, params);
  return getTripOperationById(id);
}

export async function transitionTripOperation(id, body) {
  const toStatus = String(body.toStatus ?? "").trim();
  const message = String(body.message ?? "").trim();
  const op = await getTripOperationById(id);
  if (!op) return { error: "Trip operation not found.", status: 404 };

  const validation = validateTripTransition({ fromStatus: op.status, toStatus });
  if (validation.error) return validation;

  if (toStatus === "C4_PRE_DEPARTURE") {
    const { assertReadyToTravelForDeal } = await import("./crm/crmJourneyGates.js");
    const gate = await assertReadyToTravelForDeal(op.dealId, {
      overrideReason: body.gateOverrideReason ?? body.overrideReason ?? "",
    });
    if (!gate.ok) {
      return {
        error: gate.error,
        status: gate.status ?? 403,
        blockers: gate.blockers,
      };
    }
  }

  const pool = getPool();
  const now = new Date().toISOString();

  if (!pool) {
    const all = loadJson(opsFile, []);
    const idx = all.findIndex((o) => o.id === id);
    all[idx] = { ...all[idx], status: toStatus, updatedAt: now, statusChangedAt: now };
    if (body.assignedOps !== undefined) {
      all[idx].assignedOps = String(body.assignedOps).trim();
    }
    saveJson(opsFile, all);
  } else {
    const sets = ["status = $2", "updated_at = $3", "status_changed_at = $3"];
    const params = [id, toStatus, now];
    if (body.assignedOps !== undefined) {
      sets.push(`assigned_ops = $4`);
      params.push(String(body.assignedOps).trim());
    }
    await pool.query(`UPDATE trip_operations SET ${sets.join(", ")} WHERE id = $1`, params);
  }

  await insertOpEvent(pool, {
    id: randomUUID(),
    tripOperationId: id,
    eventType: "status_change",
    fromStatus: op.status,
    toStatus,
    message: message || `Status → ${toStatus}`,
    metadata: {},
    createdAt: now,
  });

  void (async () => {
    try {
      const { syncJourneyLifecycleForDeal } = await import("./crm/crmJourneyState.js");
      await syncJourneyLifecycleForDeal(op.dealId, "trip_ops");
    } catch (err) {
      console.error("journey status sync error", err);
    }
  })();

  return getTripOperationDetail(id);
}

export async function patchTripOperation(id, body) {
  const op = await getTripOperationById(id);
  if (!op) return { error: "Trip operation not found.", status: 404 };
  const pool = getPool();
  const now = new Date().toISOString();
  const assignedOps =
    body.assignedOps !== undefined ? String(body.assignedOps).trim() : undefined;
  const handoverNotes =
    body.handoverNotes !== undefined ? String(body.handoverNotes).trim() : undefined;

  if (!pool) {
    const all = loadJson(opsFile, []);
    const idx = all.findIndex((o) => o.id === id);
    if (assignedOps !== undefined) all[idx].assignedOps = assignedOps;
    if (handoverNotes !== undefined) all[idx].handoverNotes = handoverNotes;
    all[idx].updatedAt = now;
    saveJson(opsFile, all);
    return { tripOperation: mapOpRow(all[idx]) };
  }

  const sets = ["updated_at = $2"];
  const params = [id, now];
  let i = 3;
  if (assignedOps !== undefined) {
    sets.push(`assigned_ops = $${i}`);
    params.push(assignedOps);
    i += 1;
  }
  if (handoverNotes !== undefined) {
    sets.push(`handover_notes = $${i}`);
    params.push(handoverNotes);
    i += 1;
  }
  await pool.query(`UPDATE trip_operations SET ${sets.join(", ")} WHERE id = $1`, params);
  return { tripOperation: await getTripOperationById(id) };
}

export function getTripOperationsWorkflowMeta() {
  return { statuses: TRIP_OPERATION_STATUSES };
}

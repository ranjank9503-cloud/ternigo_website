import { randomUUID } from "node:crypto";
import { getPool } from "./db.js";
import {
  getTripOperationById,
  getTripOperationDetail,
  insertOpEvent,
  patchTripOperationOpsFields,
} from "./tripOperations.js";
import {
  OPS_PIPELINE_STATUSES,
  getOpsActionsForStatus,
  AUTO_PAYMENT_METHODS,
} from "./opsManagement.js";
import { createOpsTask, completeOpsTask, listOpsTasks } from "./opsTasks.js";
import { listInstallmentsForTrip } from "./opsInstallments.js";

async function logOpsEvent(tripOperationId, message, metadata = {}) {
  const pool = getPool();
  const op = await getTripOperationById(tripOperationId);
  await insertOpEvent(pool, {
    id: randomUUID(),
    tripOperationId,
    eventType: "ops_action",
    fromStatus: op?.status ?? null,
    toStatus: op?.status ?? null,
    message,
    metadata,
    createdAt: new Date().toISOString(),
  });
}

export async function bootstrapOpsPipeline(tripOperationId) {
  await createOpsTask({
    tripOperationId,
    taskType: "accept_booking",
    title: "Accept booking request",
    dueInHours: 24,
  });
  await logOpsEvent(tripOperationId, "Ops management flow started.");
}

export async function getOpsPipelineContext(tripOperationId) {
  const op = await getTripOperationById(tripOperationId);
  if (!op) return null;
  const [tasks, installments] = await Promise.all([
    listOpsTasks({ tripOperationId }),
    listInstallmentsForTrip(tripOperationId),
  ]);
  const pipelineStatus = op.opsPipelineStatus ?? "ITINERARY_ACCEPTED";
  return {
    opsPipelineStatus: pipelineStatus,
    allowedOpsActions: getOpsActionsForStatus(pipelineStatus),
    tokenPaidPaise: op.tokenPaidPaise ?? 0,
    totalSellingPaise: op.totalSellingPaise ?? 0,
    dealId: op.dealId,
    bookingConfirmedAt: op.bookingConfirmedAt ?? null,
    voucherGeneratedAt: op.voucherGeneratedAt ?? null,
    tasks,
    installments,
  };
}

async function completeOpenTask(tripOperationId, taskType) {
  const tasks = await listOpsTasks({ tripOperationId });
  const match = tasks.find((t) => t.taskType === taskType && t.status === "open");
  if (match) await completeOpsTask(match.id);
}

/** Internal: apply token paid from Request management (not exposed as manual ops action). */
export async function applySalesTokenPayment(tripOperationId, body = {}) {
  const op = await getTripOperationById(tripOperationId);
  if (!op) return { error: "Trip operation not found.", status: 404 };

  let amountPaise;
  if (body.amountPaise != null && body.amountPaise !== "") {
    amountPaise = Math.round(Number(body.amountPaise));
  } else if (body.amountInr != null && body.amountInr !== "") {
    amountPaise = Math.round(Number(body.amountInr) * 100);
  }
  const method = String(body.paymentMethod ?? "payment_gateway");
  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    return { error: "amountInr or amountPaise required.", status: 400 };
  }
  if (
    op.opsPipelineStatus === "TOKEN_PAID" &&
    (op.tokenPaidPaise ?? 0) >= amountPaise
  ) {
    return { ok: true, skipped: true };
  }
  let total = 0;
  if (body.totalSellingPaise != null) total = Math.round(Number(body.totalSellingPaise));
  else if (body.totalSellingInr != null) total = Math.round(Number(body.totalSellingInr) * 100);
  else total = op.totalSellingPaise ?? 0;
  const minToken = total > 0 ? Math.ceil(total * 0.1) : 0;
  if (minToken > 0 && amountPaise < minToken) {
    return {
      error: `Token must be at least 10% of selling price (min ₹${minToken / 100}).`,
      status: 400,
    };
  }
  const note = String(body.note ?? "").trim();
  await patchTripOperationOpsFields(tripOperationId, {
    opsPipelineStatus: "TOKEN_PAID",
    tokenPaidPaise: amountPaise,
    totalSellingPaise: total > 0 ? total : op.totalSellingPaise,
  });
  await createOpsTask({
    tripOperationId,
    taskType: "enter_voucher_details",
    title: "Enter voucher details",
    dueInHours: 48,
  });
  if (!AUTO_PAYMENT_METHODS.has(method)) {
    await createOpsTask({
      tripOperationId,
      taskType: "collect_installment",
      title: `Verify manual token payment (${method})`,
      dueInHours: 24,
    });
  }
  await logOpsEvent(tripOperationId, "Token recorded from Request management.", {
    amountPaise,
    method,
    note,
  });
  return { ok: true };
}

export async function runOpsAction(tripOperationId, action, body = {}) {
  const op = await getTripOperationById(tripOperationId);
  if (!op) return { error: "Trip operation not found.", status: 404 };

  if (action === "start_token_collection" || action === "record_token_paid") {
    return {
      error:
        "Token collection is done in Request management (sales deal). Open the linked sales deal to send a Razorpay token link.",
      status: 400,
    };
  }

  const status = op.opsPipelineStatus ?? "ITINERARY_ACCEPTED";
  const allowed = getOpsActionsForStatus(status);
  if (!allowed.includes(action)) {
    return { error: `Action "${action}" not allowed from ${status}.`, status: 400 };
  }

  const note = String(body.note ?? "").trim();

  switch (action) {
    case "request_booking":
      await patchTripOperationOpsFields(tripOperationId, { opsPipelineStatus: "BOOKING_REQUESTED" });
      await createOpsTask({
        tripOperationId,
        taskType: "accept_booking",
        title: "Ops: accept booking",
        dueInHours: 24,
      });
      await logOpsEvent(tripOperationId, "Booking requested.", { note });
      break;

    case "accept_booking":
      await patchTripOperationOpsFields(tripOperationId, { opsPipelineStatus: "BOOKING_ACCEPTED" });
      await completeOpenTask(tripOperationId, "accept_booking");
      await logOpsEvent(tripOperationId, "Booking accepted by ops.", { note });
      break;

    case "reject_booking":
      await patchTripOperationOpsFields(tripOperationId, { opsPipelineStatus: "ITINERARY_ACCEPTED" });
      await logOpsEvent(tripOperationId, "Booking rejected.", { note });
      break;

    case "confirm_booking":
      await patchTripOperationOpsFields(tripOperationId, {
        opsPipelineStatus: "BOOKING_CONFIRMED",
        bookingConfirmedAt: new Date().toISOString(),
      });
      await logOpsEvent(tripOperationId, "Booking confirmed.", { note });
      break;

    case "request_voucher_generation":
      await patchTripOperationOpsFields(tripOperationId, { opsPipelineStatus: "VOUCHER_PENDING" });
      await createOpsTask({
        tripOperationId,
        taskType: "generate_voucher",
        title: "Generate voucher (LP booking)",
        dueInHours: 48,
      });
      await logOpsEvent(tripOperationId, "Voucher generation requested.", { note });
      break;

    case "enter_voucher_details":
      await completeOpenTask(tripOperationId, "enter_voucher_details");
      await logOpsEvent(tripOperationId, "Voucher details entered.", { note });
      break;

    case "mark_voucher_generated":
      await patchTripOperationOpsFields(tripOperationId, {
        opsPipelineStatus: "VOUCHER_GENERATED",
        voucherGeneratedAt: new Date().toISOString(),
      });
      await completeOpenTask(tripOperationId, "generate_voucher");
      await logOpsEvent(tripOperationId, "Voucher generated.", { note });
      break;

    case "record_full_payment":
      await patchTripOperationOpsFields(tripOperationId, { opsPipelineStatus: "PAYMENT_COMPLETE" });
      await logOpsEvent(tripOperationId, "Full payment completed.", { note });
      break;

    case "add_installment":
      return {
        error: "Use POST /crm/trip-operations/:id/installments to add installment schedule.",
        status: 400,
      };

    case "request_flight":
      await createOpsTask({
        tripOperationId,
        taskType: "flight_booking",
        title: "Flight booking request",
        dueInHours: 48,
      });
      await logOpsEvent(tripOperationId, "Flight booking requested.", { note });
      break;

    case "request_extra_services":
      await createOpsTask({
        tripOperationId,
        taskType: "extra_services",
        title: "Extra services request",
        dueInHours: 48,
      });
      await logOpsEvent(tripOperationId, "Extra services requested.", { note });
      break;

    case "mark_on_trip":
      await patchTripOperationOpsFields(tripOperationId, { opsPipelineStatus: "ON_TRIP" });
      await logOpsEvent(tripOperationId, "Traveler on trip.", { note });
      break;

    case "mark_trip_complete":
      await patchTripOperationOpsFields(tripOperationId, { opsPipelineStatus: "TRIP_COMPLETE" });
      await logOpsEvent(tripOperationId, "Trip complete.", { note });
      break;

    default:
      return { error: "Unknown action.", status: 400 };
  }

  const detail = await getTripOperationDetail(tripOperationId);
  return { detail, ops: await getOpsPipelineContext(tripOperationId) };
}

export async function syncOpsPaymentFromDeal(dealId, amountPaise, method = "payment_gateway") {
  const { getTripOperationByDealId } = await import("./tripOperations.js");
  const op = await getTripOperationByDealId(dealId);
  if (!op) return;
  const status = op.opsPipelineStatus ?? "ITINERARY_ACCEPTED";
  if (status === "TOKEN_PAID" && (op.tokenPaidPaise ?? 0) >= amountPaise) {
    return;
  }
  if (status === "ITINERARY_ACCEPTED" || status === "TOKEN_COLLECTION") {
    await applySalesTokenPayment(op.id, {
      amountPaise,
      paymentMethod: method,
      totalSellingPaise: op.totalSellingPaise,
      note: "Auto-sync from sales token payment.",
    });
  } else if (
    status !== "PAYMENT_COMPLETE" &&
    status !== "TRIP_COMPLETE" &&
    status !== "VOUCHER_GENERATED"
  ) {
    await runOpsAction(op.id, "record_full_payment", { note: "Auto-sync from payment." });
  }
}

export { OPS_PIPELINE_STATUSES };

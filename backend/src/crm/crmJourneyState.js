import { getPool } from "../db.js";
import { writeCrmAudit } from "./crmAudit.js";
import { getJourneyById, getJourneyByLegacyDealId } from "./journeys.js";

export const JOURNEY_STATUSES = [
  "Planning",
  "Booked",
  "Preparing",
  "ReadyToTravel",
  "Travelling",
  "Complete",
  "Amended",
  "Cancelled",
];

const TRIP_STATUS_RANK = {
  C1_HANDOVER: 1,
  C2_SUPPLIERS: 2,
  C3_DOCUMENTS: 3,
  C4_PRE_DEPARTURE: 4,
  C5_ON_TRIP: 5,
  C6_POST_TRIP: 6,
  C7_COMPLETE: 7,
  C_CANCELLED: 99,
};

function statusFromDealAndOp(deal, op) {
  if (!deal) return "Planning";
  if (deal.status === "CLOSED_LOST") return "Cancelled";
  if (op?.status === "C_CANCELLED") return "Cancelled";
  if (op?.status === "C7_COMPLETE" || op?.status === "C6_POST_TRIP") return "Complete";
  if (op?.status === "C5_ON_TRIP") return "Travelling";
  if (op?.status === "C4_PRE_DEPARTURE") return "ReadyToTravel";
  if (op && TRIP_STATUS_RANK[op.status] >= 1) return "Preparing";
  if (deal.status === "CLOSED_WON" || deal.status === "PAYMENT_PENDING") return "Booked";
  return "Planning";
}

export async function syncJourneyLifecycleForDeal(dealId, actorId = "sync") {
  const deal = await (await import("../deals.js")).getDealById(dealId);
  const journey = await getJourneyByLegacyDealId(dealId);
  if (!journey || !deal) return null;

  const { getTripOperationByDealId } = await import("../tripOperations.js");
  const op = await getTripOperationByDealId(dealId);
  const nextStatus = statusFromDealAndOp(deal, op);

  const pool = getPool();
  if (!pool) return journey;

  if (nextStatus === journey.journeyStatus) return journey;

  const departure = journey.departureDate ?? deal.departureDate ?? null;
  const returnDate = journey.returnDate ?? null;

  await pool.query(
    `UPDATE journeys SET journey_status = $2, destination_label = COALESCE(NULLIF($3, ''), destination_label),
       departure_date = COALESCE($4, departure_date), updated_at = NOW()
     WHERE id = $1`,
    [journey.id, nextStatus, deal.destinationLabel ?? "", departure],
  );

  const refreshed = await getJourneyById(journey.id);
  await writeCrmAudit({
    actorId,
    action: "journey_status_sync",
    entityType: "journey",
    entityId: journey.id,
    before: { journeyStatus: journey.journeyStatus },
    after: { journeyStatus: nextStatus },
  });
  return refreshed;
}

export async function patchJourney(journeyId, body, actorId = "") {
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };

  const journey = await getJourneyById(journeyId);
  if (!journey) return { error: "Journey not found.", status: 404 };

  const sets = ["updated_at = NOW()"];
  const params = [journeyId];
  let i = 2;

  if (body.journeyStatus !== undefined) {
    const st = String(body.journeyStatus ?? "").trim();
    if (!JOURNEY_STATUSES.includes(st)) {
      return { error: `journeyStatus must be one of ${JOURNEY_STATUSES.join(", ")}`, status: 400 };
    }
    sets.push(`journey_status = $${i}`);
    params.push(st);
    i += 1;
  }
  if (body.departureDate !== undefined) {
    sets.push(`departure_date = $${i}`);
    params.push(body.departureDate ? String(body.departureDate).slice(0, 10) : null);
    i += 1;
  }
  if (body.returnDate !== undefined) {
    sets.push(`return_date = $${i}`);
    params.push(body.returnDate ? String(body.returnDate).slice(0, 10) : null);
    i += 1;
  }
  if (body.destinationLabel !== undefined) {
    sets.push(`destination_label = $${i}`);
    params.push(String(body.destinationLabel ?? "").trim());
    i += 1;
  }

  await pool.query(`UPDATE journeys SET ${sets.join(", ")} WHERE id = $1`, params);
  const updated = await getJourneyById(journeyId);

  if (body.departureDate !== undefined && journey.legacyDealId) {
    const { recalcPaymentScheduleForDeal } = await import("./crmPaymentSchedule.js");
    await recalcPaymentScheduleForDeal(journey.legacyDealId, String(body.departureDate).slice(0, 10));
  }

  await writeCrmAudit({
    actorId: actorId || "staff",
    action: "patch",
    entityType: "journey",
    entityId: journeyId,
    before: journey,
    after: updated,
  });

  return { journey: updated };
}
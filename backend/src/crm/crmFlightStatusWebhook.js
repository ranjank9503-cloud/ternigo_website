import { getPool } from "../db.js";
import { getDealById } from "../deals.js";
import { getJourneyByLegacyDealId } from "./journeys.js";
import { getTravellerByLegacyDealId } from "./travellers.js";
import { logCrmActivity } from "./crmActivities.js";
import { createCrmTask } from "./crmTasks.js";
import { runAutomation } from "./crmAutomationEngine.js";
import { runE9FlightScheduleAlert } from "./crmAutomationJourney.js";

/**
 * Ingest flight partner webhook (P2 E9).
 * Body: { dealId?, journeyId?, flightNumber?, eventType?, message?, previousDepartureAt?, departureAt?, ok? }
 */
export async function ingestFlightStatusWebhook(body = {}) {
  const eventType = String(body.eventType ?? body.event ?? "schedule_change").trim().toLowerCase();

  if (eventType === "health" || eventType === "ping") {
    const ok = body.ok !== false && body.status !== "error";
    if (!ok) {
      await runE9FlightScheduleAlert({ forceAlert: true });
      return { ok: true, handled: "integration_health" };
    }
    await rememberFlightWebhookHealth(true);
    return { ok: true, handled: "health_ok" };
  }

  let dealId = String(body.dealId ?? body.deal_id ?? "").trim();
  const journeyId = String(body.journeyId ?? body.journey_id ?? "").trim();
  const pool = getPool();

  if (!dealId && journeyId && pool) {
    const j = await pool.query(`SELECT legacy_deal_id FROM journeys WHERE id = $1 LIMIT 1`, [
      journeyId,
    ]);
    dealId = String(j.rows[0]?.legacy_deal_id ?? "").trim();
  }

  if (!dealId) {
    return { ok: false, error: "dealId or journeyId required.", status: 400 };
  }

  const deal = await getDealById(dealId);
  if (!deal) {
    return { ok: false, error: "Deal not found.", status: 404 };
  }

  const journey = await getJourneyByLegacyDealId(dealId);
  const traveller = await getTravellerByLegacyDealId(dealId);
  const flightNumber = String(body.flightNumber ?? body.flight_number ?? "").trim();
  const message = String(body.message ?? "").trim();
  const prev = String(body.previousDepartureAt ?? body.previous_departure_at ?? "").trim();
  const next = String(body.departureAt ?? body.departure_at ?? "").trim();

  const summary =
    message ||
    [
      flightNumber && `Flight ${flightNumber}`,
      eventType.replace(/_/g, " "),
      prev && next ? `${prev} → ${next}` : next || prev,
    ]
      .filter(Boolean)
      .join(" · ");

  if (traveller?.id) {
    await logCrmActivity({
      travellerId: traveller.id,
      journeyId: journey?.id ?? null,
      channel: "system",
      direction: "inbound",
      outcome: "flight_schedule_change",
      note: `E9: ${summary}`,
      authorId: "integration",
      automated: true,
    });
  }

  const ownerId = String(journey?.ownerId ?? traveller?.ownerId ?? deal.assignedTo ?? "").trim();
  const taskTitle = flightNumber
    ? `E9: ${flightNumber} schedule change`
    : "E9: Flight schedule change";

  if (pool) {
    const dup = await pool.query(
      `SELECT id FROM crm_tasks
       WHERE title = $1 AND status IN ('open','in_progress')
         AND created_at >= NOW() - interval '12 hours'
       LIMIT 1`,
      [taskTitle],
    );
    if (!dup.rows.length) {
      await createCrmTask(
        {
          taskType: "Follow-up",
          title: taskTitle,
          description: `${summary || "Schedule change from flight feed"} · Verify itinerary and traveller WA.`,
          ownerId,
          travellerId: traveller?.id ?? null,
          journeyId: journey?.id ?? null,
          priority: eventType === "cancellation" ? "high" : "normal",
          channel: "whatsapp",
          dueAt: new Date().toISOString(),
        },
        "system",
      );
    }
  }

  await runAutomation("E9", {
    triggerKind: "event",
    idempotencyKey: `E9:webhook:${dealId}:${eventType}:${next || prev || flightNumber || "x"}`,
    ctx: {
      scheduleChange: true,
      dealId,
      journeyId: journey?.id ?? null,
      flightNumber,
      eventType,
      summary,
    },
  });

  await rememberFlightWebhookHealth(true);

  return {
    ok: true,
    handled: "schedule_change",
    dealId,
    journeyId: journey?.id ?? null,
  };
}

async function rememberFlightWebhookHealth(ok) {
  const pool = getPool();
  if (!pool) return;
  try {
    const { setSiteConfig } = await import("../siteConfig.js");
    await setSiteConfig("crm_flight_webhook_health", {
      ok: Boolean(ok),
      lastEventAt: new Date().toISOString(),
    });
  } catch {
    /* non-fatal */
  }
}
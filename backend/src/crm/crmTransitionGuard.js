import { getDealById } from "../deals.js";
import { pipelineFromDealStatus } from "./crmPipelineMap.js";
import { hasManualDispositionForDealTransition } from "./crmActivities.js";
import { applyTravellerDisposition } from "./crmDispositions.js";
import { syncTravellersFromDeals } from "./crmSyncFromDeals.js";
import { getTravellerByLegacyDealId } from "./travellers.js";

export function isDispositionRequiredOnTransition() {
  const raw = String(process.env.CRM_REQUIRE_DISPOSITION_ON_TRANSITION ?? "").trim().toLowerCase();
  if (raw === "false" || raw === "0" || raw === "no") return false;
  if (raw === "true" || raw === "1" || raw === "yes") return true;
  return process.env.NODE_ENV === "production";
}

function mapLossReasonToTravellerReason(lossReason) {
  const map = {
    UNRESPONSIVE_GHOSTED: "Unresponsive / ghosted",
    PRICE_TOO_HIGH: "Price too high",
    COMPETITOR_BOOKED: "Booked competitor",
    TRIP_CANCELLED: "Trip cancelled",
    INVALID_LEAD: "Invalid lead",
    OTHER: "Other",
  };
  return map[String(lossReason ?? "").trim()] ?? String(lossReason ?? "").trim();
}

/**
 * Admin-initiated deal transitions must include disposition (or a very recent log outcome).
 */
export async function prepareAdminDealTransition(dealId, body, adminUser) {
  const toStatus = String(body?.toStatus ?? "").trim();
  if (!toStatus) {
    return { error: "toStatus is required.", status: 400 };
  }

  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };
  if (deal.status === toStatus) {
    return { error: "Status is unchanged.", status: 400 };
  }

  if (body?.skipDispositionGuard === true && adminUser?.isSuperAdmin) {
    return { dealBody: body };
  }

  if (!isDispositionRequiredOnTransition()) {
    return { dealBody: body };
  }

  const pipeline = pipelineFromDealStatus(toStatus);
  const disposition = body?.disposition ?? null;
  const authorId = adminUser?.username ?? "";

  if (disposition?.channel && disposition?.outcome) {
    await syncTravellersFromDeals();
    const traveller = await getTravellerByLegacyDealId(dealId);
    if (!traveller) {
      return {
        error: "Traveller record not found for this deal. Open My Day once to sync, then retry.",
        status: 409,
      };
    }

    let reason = String(disposition.reason ?? "").trim();
    if (toStatus === "CLOSED_LOST" && body.lossReason) {
      reason = mapLossReasonToTravellerReason(body.lossReason);
    }
    if (toStatus === "ON_HOLD" && body.snoozeNote) {
      reason = String(body.snoozeNote).trim();
    }

    const dispResult = await applyTravellerDisposition(
      traveller.id,
      {
        channel: String(disposition.channel).toLowerCase(),
        outcome: String(disposition.outcome).toLowerCase(),
        note: String(disposition.note ?? body.message ?? "").trim(),
        reason,
        stage: pipeline.stage,
        status: pipeline.status,
        nextFollowUpAt: body.nextFollowUpAt,
        version: traveller.version,
      },
      adminUser,
    );
    if (dispResult.error) return dispResult;

    const refreshed = await getDealById(dealId);
    if (refreshed?.status === toStatus) {
      return { alreadyApplied: true, dealId };
    }

    const { disposition: _d, skipDispositionGuard: _s, ...dealBody } = body;
    return { dealBody };
  }

  const since = deal.statusChangedAt ? new Date(deal.statusChangedAt) : new Date(Date.now() - 30 * 60 * 1000);
  const covered = await hasManualDispositionForDealTransition({
    legacyDealId: dealId,
    authorId,
    toPipelineStatus: pipeline,
    since,
  });

  if (!covered) {
    return {
      error:
        "Stage changes require a disposition. Use Log outcome, or add channel and outcome when saving stage.",
      status: 400,
    };
  }

  const { disposition: _d, skipDispositionGuard: _s, ...dealBody } = body;
  return { dealBody };
}
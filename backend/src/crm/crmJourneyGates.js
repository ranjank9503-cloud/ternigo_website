import { getJourneyById } from "./journeys.js";

function tripStageRank(status) {
  const order = [
    "C1_HANDOVER",
    "C2_SUPPLIERS",
    "C3_DOCUMENTS",
    "C4_PRE_DEPARTURE",
    "C5_ON_TRIP",
    "C6_POST_TRIP",
    "C7_COMPLETE",
    "C_CANCELLED",
  ];
  const idx = status ? order.indexOf(status) : -1;
  return idx >= 0 ? idx : 0;
}

/** @typedef {"done"|"warn"|"blocked"|"pending"|"locked"} ChecklistState */

/**
 * @returns {Array<{ id: string, title: string, detail: string, state: ChecklistState }>}
 */
export function buildJourneyGateChecklist({ detail, journey, portalUploads = [] }) {
  const deal = detail?.deal;
  const op = detail?.tripOperation;
  const payments = detail?.payments ?? [];
  const paidPaise = payments
    .filter((p) => p.status === "PAID" || p.paidAt)
    .reduce((sum, p) => sum + (p.amountPaise ?? 0), 0);
  const tokenPaise = op?.tokenPaidPaise ?? deal?.tokenAmountPaise ?? 0;
  const depositDone = tokenPaise > 0 || paidPaise > 0;
  const stage = tripStageRank(op?.status);

  const passportOk = portalUploads.some(
    (u) => u.documentType === "passport" && u.status === "accepted",
  );
  const panOk = portalUploads.some((u) => u.documentType === "pan" && u.status === "accepted");

  const quoteWon =
    deal?.status === "CLOSED_WON" ||
    deal?.status === "PAYMENT_PENDING" ||
    journey?.journeyStatus === "Booked";

  let documentsState = /** @type {ChecklistState} */ ("pending");
  if (stage > tripStageRank("C3_DOCUMENTS")) documentsState = "done";
  else if (op?.status === "C3_DOCUMENTS") {
    documentsState = passportOk && panOk ? "done" : passportOk ? "warn" : "warn";
  } else if (stage < tripStageRank("C2_SUPPLIERS")) documentsState = "locked";

  const totalSell = op?.totalSellingPaise ?? 0;
  const balanceOk = totalSell > 0 && paidPaise + tokenPaise >= totalSell;

  return [
    {
      id: "quote",
      title: "Quote accepted",
      detail: deal?.status ? `Deal ${deal.status}` : journey?.journeyStatus ?? "—",
      state: quoteWon ? "done" : "blocked",
    },
    {
      id: "deposit",
      title: "Deposit received",
      detail: depositDone ? "Token or payment on file" : "No deposit recorded",
      state: depositDone ? "done" : "warn",
    },
    {
      id: "handover",
      title: "Ops handover",
      detail: op ? `Trip op ${op.status?.replace(/^C\d+_/, "") ?? op.status}` : "No trip operation",
      state: op ? (op.status === "C1_HANDOVER" ? "warn" : "done") : "blocked",
    },
    {
      id: "suppliers",
      title: "Partners confirmed",
      detail:
        stage >= tripStageRank("C2_SUPPLIERS")
          ? "Supplier stage started or complete"
          : "Complete handover first",
      state:
        stage >= tripStageRank("C4_PRE_DEPARTURE")
          ? "done"
          : stage >= tripStageRank("C2_SUPPLIERS")
            ? op?.status === "C2_SUPPLIERS"
              ? "warn"
              : "pending"
            : "locked",
    },
    {
      id: "documents",
      title: "Documents verified",
      detail: passportOk
        ? "Passport accepted from portal or ops"
        : "Passport / PAN verification pending",
      state: documentsState,
    },
    {
      id: "balance",
      title: "Balance settled",
      detail: balanceOk
        ? "Selling total covered by payments"
        : totalSell > 0
          ? "Outstanding balance before travel kit"
          : "Set commercial total on trip op",
      state: balanceOk ? "done" : totalSell > 0 ? "warn" : "pending",
    },
  ];
}

/**
 * Ready-to-travel when required gates are green (vouchers line excluded).
 */
export function evaluateReadyToTravel(checklist) {
  const required = ["quote", "deposit", "handover", "suppliers", "documents", "balance"];
  const blockers = [];
  for (const id of required) {
    const row = checklist.find((c) => c.id === id);
    if (!row) continue;
    if (row.state === "blocked" || row.state === "warn") {
      blockers.push({ id: row.id, title: row.title, state: row.state, detail: row.detail });
    }
  }
  return {
    ready: blockers.length === 0,
    blockers,
    checklist,
  };
}

export async function getJourneyGatesByJourneyId(journeyId) {
  const journey = await getJourneyById(journeyId);
  if (!journey) return { error: "Journey not found.", status: 404 };

  const dealId = journey.legacyDealId;
  if (!dealId) {
    return {
      journey,
      gates: evaluateReadyToTravel(
        buildJourneyGateChecklist({ detail: null, journey, portalUploads: [] }),
      ),
    };
  }

  const { getDealDetail } = await import("../deals.js");
  const detail = await getDealDetail(dealId);
  let portalUploads = [];
  try {
    const { listPortalUploadsForDeal } = await import("../travelerPortal.js");
    portalUploads = await listPortalUploadsForDeal(dealId);
  } catch {
    portalUploads = [];
  }

  const checklist = buildJourneyGateChecklist({ detail, journey, portalUploads });
  const gates = evaluateReadyToTravel(checklist);
  return { journey, dealId, gates, portalUploads };
}

export async function assertReadyToTravelForDeal(dealId, { overrideReason = "" } = {}) {
  const { getJourneyByLegacyDealId } = await import("./journeys.js");
  const journey = await getJourneyByLegacyDealId(dealId);
  if (!journey) return { ok: true, skipped: true, reason: "no_journey" };

  const result = await getJourneyGatesByJourneyId(journey.id);
  if (result.error) return { ok: true, skipped: true };

  if (result.gates.ready) return { ok: true };

  const reason = String(overrideReason ?? "").trim();
  if (reason.length >= 8) {
    return { ok: true, overridden: true, overrideReason: reason, blockers: result.gates.blockers };
  }

  return {
    ok: false,
    status: 403,
    error: "Ready-to-travel gate is not satisfied. Provide gateOverrideReason (min 8 chars) to force.",
    blockers: result.gates.blockers,
  };
}
/** Bridge: sales `deals.status` ↔ PRD traveller stage/status (until deals are retired). */

const TERMINAL_DEAL = new Set(["CLOSED_WON", "CLOSED_LOST"]);

export function pipelineFromDealStatus(dealStatus) {
  const s = String(dealStatus ?? "").trim();
  switch (s) {
    case "NEW_INGESTED":
      return { stage: "PRE_QUALIFIED", status: "Untouched" };
    case "DISCOVERY_PENDING":
      return { stage: "QUALIFIED", status: "Discovery" };
    case "QUOTE_IN_PROGRESS":
      return { stage: "QUALIFIED", status: "Planning itinerary" };
    case "PROPOSAL_SENT":
      return { stage: "QUALIFIED", status: "Quote sent" };
    case "REVISION_REQUESTED":
      return { stage: "QUALIFIED", status: "Negotiating" };
    case "PAYMENT_PENDING":
      return { stage: "QUALIFIED", status: "Negotiating" };
    case "ON_HOLD":
      return { stage: "QUALIFIED", status: "On hold" };
    case "TRIP_DEFERRED":
      return { stage: "QUALIFIED", status: "On hold" };
    case "CLOSED_WON":
      return { stage: "CUSTOMER", status: "Upcoming journey" };
    case "CLOSED_LOST":
      return { stage: "QUALIFIED", status: "Lost" };
    default:
      return { stage: "QUALIFIED", status: "Discovery" };
  }
}

export function dealStatusFromPipeline(stage, status) {
  const st = String(stage ?? "").trim();
  const sub = String(status ?? "").trim();
  if (st === "PRE_QUALIFIED") {
    if (sub === "Lost" || sub === "Not interested") return "CLOSED_LOST";
    return "NEW_INGESTED";
  }
  if (st === "CUSTOMER") return "CLOSED_WON";
  if (sub === "Lost" || sub === "Not interested") return "CLOSED_LOST";
  if (sub === "On hold") return "ON_HOLD";
  if (sub === "Quote sent") return "PROPOSAL_SENT";
  if (sub === "Planning itinerary") return "QUOTE_IN_PROGRESS";
  if (sub === "Negotiating") return "REVISION_REQUESTED";
  if (sub === "Booked") return "CLOSED_WON";
  return "DISCOVERY_PENDING";
}

export function isOpenPipeline(stage, status) {
  const sub = String(status ?? "").trim();
  if (sub === "Lost" || sub === "Not interested" || sub === "Booked") return false;
  return !TERMINAL_DEAL.has(dealStatusFromPipeline(stage, status));
}

export const DISPOSITION_CHANNELS = ["call", "whatsapp", "email", "meeting", "system"];
export const DISPOSITION_OUTCOMES = [
  "connected",
  "no_answer",
  "busy",
  "switched_off",
  "wrong_number",
  "asked_to_call_back",
  "replied_whatsapp_email",
];

export const CRM_TASK_TYPES = ["Follow-up", "To-do", "Document", "Partner", "Payment"];
export const CRM_TASK_STATUSES = ["open", "in_progress", "done", "cancelled"];
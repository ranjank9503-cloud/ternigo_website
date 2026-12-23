export const DEAL_STATUS_LABELS: Record<string, string> = {
  NEW_INGESTED: "New ingested",
  DISCOVERY_PENDING: "Discovery pending",
  QUOTE_IN_PROGRESS: "Quote in progress",
  PROPOSAL_SENT: "Proposal sent",
  REVISION_REQUESTED: "Revision requested",
  TRIP_DEFERRED: "Trip deferred",
  PAYMENT_PENDING: "Payment pending",
  ON_HOLD: "On hold",
  CLOSED_WON: "Closed won",
  CLOSED_LOST: "Closed lost",
};

export const LOSS_REASON_LABELS: Record<string, string> = {
  PRICE_TOO_HIGH: "Price too high",
  COMPETITOR_BOOKED: "Competitor booked",
  TRIP_CANCELLED: "Trip cancelled",
  UNRESPONSIVE_GHOSTED: "Unresponsive / ghosted",
  INVALID_LEAD: "Invalid lead",
  OTHER: "Other",
};

export function dealStatusBadgeClass(status: string): string {
  if (status === "NEW_INGESTED") return "bg-teal-100 text-teal-900";
  if (status === "ON_HOLD" || status === "TRIP_DEFERRED") return "bg-violet-100 text-violet-900";
  if (status === "CLOSED_LOST") return "bg-rose-100 text-rose-900";
  if (status === "CLOSED_WON") return "bg-emerald-100 text-emerald-900";
  if (status === "PAYMENT_PENDING") return "bg-amber-100 text-amber-900";
  return "bg-sky-100 text-sky-900";
}

export const PIPELINE_BUCKETS: PipelineBucket[] = [
  {
    key: "intake",
    label: "Intake",
    statuses: ["NEW_INGESTED", "DISCOVERY_PENDING"],
  },
  {
    key: "quote",
    label: "Quote & proposal",
    statuses: ["QUOTE_IN_PROGRESS", "PROPOSAL_SENT", "REVISION_REQUESTED"],
  },
  {
    key: "close",
    label: "Payment & hold",
    statuses: ["PAYMENT_PENDING", "ON_HOLD", "TRIP_DEFERRED"],
  },
  {
    key: "closed",
    label: "Closed",
    statuses: ["CLOSED_WON", "CLOSED_LOST"],
  },
];

export type PipelineBucket = {
  key: string;
  label: string;
  statuses: string[];
};

export type DealSlaFlags = {
  slaWarningAt?: string | null;
  slaFirstTouchBreachedAt?: string | null;
  atRiskAt?: string | null;
  slaBreachCount?: number;
  status?: string;
};

/** UI hints from SLA worker (Phase 2). */
export function dealSlaIndicators(deal: DealSlaFlags): { key: string; label: string; className: string }[] {
  const tags: { key: string; label: string; className: string }[] = [];
  if (deal.slaWarningAt && deal.status === "NEW_INGESTED") {
    tags.push({
      key: "warn",
      label: "SLA warning",
      className: "bg-amber-100 text-amber-900",
    });
  }
  if (deal.slaFirstTouchBreachedAt) {
    tags.push({
      key: "breach",
      label: "First-touch breach",
      className: "bg-rose-100 text-rose-900",
    });
  }
  if (deal.atRiskAt) {
    tags.push({
      key: "risk",
      label: "At risk",
      className: "bg-red-100 text-red-900",
    });
  }
  if ((deal.slaBreachCount ?? 0) > 0 && tags.length === 0) {
    tags.push({
      key: "breaches",
      label: `SLA breaches: ${deal.slaBreachCount}`,
      className: "bg-slate-100 text-slate-700",
    });
  }
  return tags;
}

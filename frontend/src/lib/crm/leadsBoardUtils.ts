import type { CrmPipelineConfig, CrmTravellerRecord } from "@/lib/adminCrmApi";
import {
  followUpChipClass,
  formatFollowUpLabel,
  travellerDetailLine,
  travellerInitials,
} from "@/lib/crm/leadsListUtils";

export type BoardStageTab = "PRE_QUALIFIED" | "QUALIFIED" | "CUSTOMER";

export const BOARD_STAGE_TABS: { id: BoardStageTab; label: string }[] = [
  { id: "PRE_QUALIFIED", label: "Pre-qualified Lead" },
  { id: "QUALIFIED", label: "Qualified Lead" },
  { id: "CUSTOMER", label: "Customer" },
];

const TERMINAL_STATUSES = new Set(["Lost", "Not interested", "Booked"]);

/** Status order per stage tab (design 03). */
const PQ_COLUMN_ORDER = [
  "Untouched",
  "Attempting contact",
  "Interested",
  "Not interested",
  "Lost",
];

const QUALIFIED_COLUMN_ORDER = [
  "Discovery",
  "Planning itinerary",
  "Quote sent",
  "Negotiating",
  "On hold",
  "Lost",
  "Not interested",
];

const CUSTOMER_COLUMN_ORDER = ["Upcoming journey", "Booked"];

export type BoardColumn = {
  stage: string;
  status: string;
  label: string;
  dotColor: string;
  terminal?: boolean;
  narrow?: boolean;
};

const STATUS_DOT: Record<string, string> = {
  Untouched: "#7cc4f0",
  "Attempting contact": "#0b5cad",
  Interested: "#0f6e66",
  "Not interested": "#7a8899",
  Lost: "#b42318",
  Discovery: "#0b5cad",
  "Planning itinerary": "#0b5cad",
  "Quote sent": "#0f6e66",
  Negotiating: "#8a5300",
  "On hold": "#7a8899",
  "Upcoming journey": "#0f6e66",
  Booked: "#051c33",
};

export function columnsForStageTab(
  pipeline: CrmPipelineConfig,
  tab: BoardStageTab,
): BoardColumn[] {
  const order =
    tab === "PRE_QUALIFIED"
      ? PQ_COLUMN_ORDER
      : tab === "QUALIFIED"
        ? QUALIFIED_COLUMN_ORDER
        : CUSTOMER_COLUMN_ORDER;

  const statusToStage = new Map<string, string>();
  for (const stage of pipeline.stages) {
    for (const status of stage.statuses) {
      statusToStage.set(status, stage.id);
    }
  }

  const cols: BoardColumn[] = [];
  for (const status of order) {
    const stage = statusToStage.get(status);
    if (!stage) continue;
    if (tab === "PRE_QUALIFIED" && stage === "CUSTOMER") continue;
    if (tab === "QUALIFIED" && stage === "CUSTOMER") continue;
    if (tab === "CUSTOMER" && stage !== "CUSTOMER") continue;
    if (tab === "PRE_QUALIFIED" && stage === "QUALIFIED" && !TERMINAL_STATUSES.has(status)) {
      continue;
    }
    if (tab === "QUALIFIED" && stage === "PRE_QUALIFIED") continue;

    const terminal = TERMINAL_STATUSES.has(status);
    cols.push({
      stage,
      status,
      label: status,
      dotColor: STATUS_DOT[status] ?? "#0b5cad",
      terminal,
      narrow: terminal && tab === "PRE_QUALIFIED",
    });
  }
  return cols;
}

export function countTravellersInStage(travellers: CrmTravellerRecord[], stage: BoardStageTab) {
  return travellers.filter((t) => t.stage === stage).length;
}

export function minutesSince(iso: string | null | undefined) {
  if (!iso) return null;
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 0) return 0;
  return Math.floor(ms / 60_000);
}

export function untouchedWaitChip(t: CrmTravellerRecord) {
  const created = t.createdAt ?? null;
  const mins = minutesSince(created);
  if (mins == null) return null;
  const cls = mins >= 30 ? "crm-chip--overdue" : mins >= 20 ? "crm-chip--today" : "crm-chip--upcoming";
  const label = mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)}h`;
  return { cls, label };
}

export function boardCardFollowUp(t: CrmTravellerRecord) {
  if (!t.nextFollowUpAt) {
    return { cls: "crm-chip--overdue", label: "No next step" };
  }
  return {
    cls: followUpChipClass(t, true),
    label: formatFollowUpLabel(t.nextFollowUpAt, true),
  };
}

export function qualificationBar(complete: number, total: number) {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((complete / total) * 100));
}

export { travellerDetailLine, travellerInitials };
import type { CrmTravellerRecord } from "@/lib/adminCrmApi";

export type TravellerListFilters = {
  stage: string;
  status: string;
  leadSource: string;
  ownerId: string;
  destination: string;
  followUp: "all" | "overdue" | "today" | "none";
};

export const EMPTY_TRAVELLER_FILTERS: TravellerListFilters = {
  stage: "",
  status: "",
  leadSource: "",
  ownerId: "",
  destination: "",
  followUp: "all",
};

function dayBounds() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start, end, now: new Date() };
}

export function uniqueFilterOptions(travellers: CrmTravellerRecord[]) {
  const stage = new Set<string>();
  const status = new Set<string>();
  const leadSource = new Set<string>();
  const ownerId = new Set<string>();
  const destination = new Set<string>();
  for (const t of travellers) {
    if (t.stage) stage.add(t.stage);
    if (t.status) status.add(t.status);
    if (t.leadSource) leadSource.add(t.leadSource);
    if (t.ownerId) ownerId.add(t.ownerId);
    if (t.destinationLabel) destination.add(t.destinationLabel);
  }
  const sort = (s: Set<string>) => [...s].sort((a, b) => a.localeCompare(b));
  return {
    stage: sort(stage),
    status: sort(status),
    leadSource: sort(leadSource),
    ownerId: sort(ownerId),
    destination: sort(destination),
  };
}

export function applyTravellerFilters(
  travellers: CrmTravellerRecord[],
  filters: TravellerListFilters,
  username?: string,
): CrmTravellerRecord[] {
  const { start, end, now } = dayBounds();
  return travellers.filter((t) => {
    if (filters.stage && t.stage !== filters.stage) return false;
    if (filters.status && t.status !== filters.status) return false;
    if (filters.leadSource && (t.leadSource ?? "") !== filters.leadSource) return false;
    if (filters.ownerId === "__me__" && username && t.ownerId !== username) return false;
    if (filters.ownerId && filters.ownerId !== "__me__" && t.ownerId !== filters.ownerId) return false;
    if (
      filters.destination &&
      !t.destinationLabel.toLowerCase().includes(filters.destination.toLowerCase())
    ) {
      return false;
    }
    if (filters.followUp === "none" && t.nextFollowUpAt) return false;
    if (filters.followUp === "overdue") {
      if (!t.nextFollowUpAt || new Date(t.nextFollowUpAt) >= now) return false;
    }
    if (filters.followUp === "today") {
      if (!t.nextFollowUpAt) return false;
      const at = new Date(t.nextFollowUpAt);
      if (at < start || at > end) return false;
    }
    return true;
  });
}
import type { CrmTravellerRecord } from "@/lib/adminCrmApi";

export type LeadsSavedView = "all" | "mine" | "no_next_step" | "untouched" | "hot";

export function travellerInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatPhoneDisplay(e164: string) {
  const raw = e164.replace(/\D/g, "");
  if (raw.length >= 10) {
    const last10 = raw.slice(-10);
    return `+91 ${last10.slice(0, 5)} ${last10.slice(5)}`;
  }
  return e164 || "—";
}

export function journeySummary(t: CrmTravellerRecord) {
  const parts = [
    t.destinationLabel,
    t.departureDate
      ? new Date(t.departureDate).toLocaleDateString("en-IN", { month: "short", year: "numeric" })
      : null,
    t.travelersCount ? `${t.travelersCount} pax` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "—";
}

export function stageChipClass(stage: string) {
  if (stage === "CUSTOMER") return "crm-chip--stage-c";
  if (stage === "PRE_QUALIFIED") return "crm-chip--stage-pq";
  if (stage === "QUALIFIED") return "crm-chip--stage-q";
  return "crm-chip--stage-pq";
}

export function travellerDetailLine(t: CrmTravellerRecord) {
  const parts = [
    t.destinationLabel,
    t.departureDate
      ? new Date(t.departureDate).toLocaleDateString("en-IN", { month: "long" })
      : null,
    t.travelersCount ? `${t.travelersCount} adults` : null,
    t.budgetBand,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : journeySummary(t);
}

export function followUpChipClass(t: CrmTravellerRecord, highlightOverdue = false) {
  if (!t.nextFollowUpAt) return "crm-chip--overdue";
  const overdue = highlightOverdue && new Date(t.nextFollowUpAt) < new Date();
  if (overdue) return "crm-chip--overdue";
  const due = new Date(t.nextFollowUpAt);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(today);
  end.setHours(23, 59, 59, 999);
  if (due >= today && due <= end) return "crm-chip--today";
  return "crm-chip--upcoming";
}

export function formatFollowUpLabel(iso: string | null, highlightOverdue = false) {
  if (!iso) return "No next step";
  const due = new Date(iso);
  const now = new Date();
  const overdue = due < now;
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  let prefix = "";
  if (overdue && highlightOverdue) {
    if (due.toDateString() === y.toDateString()) prefix = "Overdue · Yesterday ";
    else prefix = "Overdue · ";
  } else if (overdue) {
    prefix = "Overdue · ";
  }
  const time = due.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  if (due.toDateString() === now.toDateString()) return `${prefix}Today ${time}`;
  if (due.toDateString() === y.toDateString()) return `${prefix}Yesterday ${time}`;
  return `${prefix}${due.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`;
}

export function stageLabel(stage: string) {
  if (stage === "PRE_QUALIFIED") return "Pre-qualified";
  if (stage === "QUALIFIED") return "Qualified";
  if (stage === "CUSTOMER") return "Customer";
  return stage.replace(/_/g, " ");
}

export function applyLeadsView(
  travellers: CrmTravellerRecord[],
  view: LeadsSavedView,
  opts: { username: string; hotMin: number },
) {
  let list = travellers;
  if (view === "mine") {
    list = list.filter((t) => t.ownerId === opts.username);
  } else if (view === "no_next_step") {
    list = list.filter((t) => !t.nextFollowUpAt);
  } else if (view === "untouched") {
    list = list.filter(
      (t) => t.stage === "PRE_QUALIFIED" && (t.status === "Untouched" || !t.firstContactAt),
    );
  } else if (view === "hot") {
    list = list.filter((t) => (t.score ?? 0) >= opts.hotMin);
  }
  return list;
}

export function viewCounts(travellers: CrmTravellerRecord[], username: string, hotMin: number) {
  return {
    all: travellers.length,
    mine: travellers.filter((t) => t.ownerId === username).length,
    no_next_step: travellers.filter((t) => !t.nextFollowUpAt).length,
    untouched: travellers.filter(
      (t) => t.stage === "PRE_QUALIFIED" && (t.status === "Untouched" || !t.firstContactAt),
    ).length,
    hot: travellers.filter((t) => (t.score ?? 0) >= hotMin).length,
  };
}
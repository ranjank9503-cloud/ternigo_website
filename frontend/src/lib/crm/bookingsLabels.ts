import { TRIP_OPERATION_STATUS_LABELS } from "@/lib/tripOperationWorkflow";

export type BookingViewFilter =
  | "all"
  | "deposit"
  | "preparing"
  | "ready"
  | "travelling"
  | "close"
  | "closed";

export function bookingFilterLabel(id: BookingViewFilter): string {
  switch (id) {
    case "all":
      return "All open";
    case "deposit":
      return "Awaiting deposit";
    case "preparing":
      return "Booked · preparing";
    case "ready":
      return "Ready to travel";
    case "travelling":
      return "Travelling";
    case "close":
      return "Back · to close";
    case "closed":
      return "Closed & cancelled";
    default:
      return id;
  }
}

export function tripOpMatchesBookingFilter(status: string, filter: BookingViewFilter): boolean {
  if (filter === "all") return status !== "C7_COMPLETE" && status !== "C_CANCELLED";
  if (filter === "deposit") return status === "C1_HANDOVER";
  if (filter === "preparing") return status === "C2_SUPPLIERS" || status === "C3_DOCUMENTS";
  if (filter === "ready") return status === "C4_PRE_DEPARTURE";
  if (filter === "travelling") return status === "C5_ON_TRIP";
  if (filter === "close") return status === "C6_POST_TRIP";
  if (filter === "closed") return status === "C7_COMPLETE" || status === "C_CANCELLED";
  return true;
}

export function bookingStatusChip(status: string): { label: string; className: string } {
  const base = TRIP_OPERATION_STATUS_LABELS[status] ?? status;
  if (status === "C1_HANDOVER") {
    return { label: "Awaiting handover", className: "bg-[#fff4e0] text-[var(--crm-warning)]" };
  }
  if (status === "C4_PRE_DEPARTURE") {
    return { label: "Ready to travel", className: "bg-[#e3f4f2] text-[var(--crm-success)]" };
  }
  if (status === "C5_ON_TRIP") {
    return { label: "Travelling", className: "bg-[var(--crm-soft)] text-[var(--crm-ink)]" };
  }
  if (status === "C6_POST_TRIP") {
    return { label: "Back · to close", className: "bg-[var(--crm-soft)] text-[var(--crm-ink-muted)]" };
  }
  if (status === "C7_COMPLETE") {
    return { label: "Closed", className: "bg-[#e3f4f2] text-[var(--crm-success)]" };
  }
  if (status === "C_CANCELLED") {
    return { label: "Cancelled", className: "bg-[#fdecea] text-[var(--crm-danger)]" };
  }
  return { label: base.replace(/^C\d+ — /, ""), className: "bg-[var(--crm-soft)] text-[var(--crm-ink)]" };
}

export function daysUntilDeparture(departureDate: string | null): number | null {
  if (!departureDate) return null;
  const dep = new Date(departureDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  dep.setHours(0, 0, 0, 0);
  return Math.round((dep.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
}

export function bookingFilterTabClass(filter: BookingViewFilter, selected: boolean): string {
  if (selected) return "bg-[var(--crm-ink)] text-white";
  switch (filter) {
    case "deposit":
      return "bg-[#fff4e0] text-[var(--crm-warning)]";
    case "ready":
      return "bg-[#e3f4f2] text-[var(--crm-success)]";
    case "closed":
      return "bg-[#f1f4f7] text-[var(--crm-ink-muted)]";
    default:
      return "bg-[var(--crm-soft)] text-[var(--crm-ink)]";
  }
}

export function formatBookingTravelDate(departureDate: string | null): string {
  if (!departureDate) return "—";
  const d = new Date(departureDate);
  if (Number.isNaN(d.getTime())) return departureDate;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function bookingPaidLabel(row: {
  tokenPaidPaise?: number;
  totalSellingPaise?: number;
}): { text: string; className: string } {
  const total = row.totalSellingPaise ?? 0;
  const paid = row.tokenPaidPaise ?? 0;
  if (total <= 0) return { text: "—", className: "crm-muted" };
  const pct = Math.min(100, Math.round((paid / total) * 100));
  if (pct >= 100) return { text: "100%", className: "font-semibold text-[var(--crm-success)]" };
  if (pct <= 0) return { text: "0%", className: "crm-muted" };
  return { text: `${pct}%`, className: "" };
}

export function bookingRowUrgent(status: string, departureDate: string | null): boolean {
  if (status === "C5_ON_TRIP" || status === "C7_COMPLETE" || status === "C_CANCELLED") return false;
  const tDays = daysUntilDeparture(departureDate);
  if (status === "C1_HANDOVER" && tDays != null && tDays <= 3) return true;
  return tDays != null && tDays <= 0;
}
export const TRIP_OPERATION_STATUS_LABELS: Record<string, string> = {
  C1_HANDOVER: "C1 — Handover received",
  C2_SUPPLIERS: "C2 — Supplier confirmation",
  C3_DOCUMENTS: "C3 — Documents & vouchers",
  C4_PRE_DEPARTURE: "C4 — Pre-departure",
  C5_ON_TRIP: "C5 — On trip",
  C6_POST_TRIP: "C6 — Post-trip",
  C7_COMPLETE: "C7 — Complete",
  C_CANCELLED: "Cancelled",
};

export function tripOpStatusBadgeClass(status: string): string {
  if (status === "C7_COMPLETE") return "bg-emerald-100 text-emerald-900";
  if (status === "C_CANCELLED") return "bg-rose-100 text-rose-900";
  if (status === "C5_ON_TRIP") return "bg-sky-100 text-sky-900";
  return "bg-slate-100 text-slate-800";
}

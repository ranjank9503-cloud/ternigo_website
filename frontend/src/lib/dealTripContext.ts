import type { DealRecord, DealTripContext } from "@/lib/adminCrmApi";
import { BUDGET_LABELS } from "@/components/planner/plannerLabels";

export type TripSelectionRow = { label: string; value: string };

function hasTripContext(ctx: DealTripContext | undefined): boolean {
  if (!ctx || typeof ctx !== "object") return false;
  if (ctx.plannerMessage || ctx.userNotes || ctx.dayCount) return true;
  const slots = ctx.slots;
  if (!slots) return false;
  return Object.values(slots).some((v) => v != null && v !== "");
}

/** Rows for CRM: planner / enquiry trip selections and traveller free text. */
export function dealTripSelectionRows(deal: DealRecord): TripSelectionRow[] {
  const rows: TripSelectionRow[] = [];
  const ctx = deal.tripContext ?? {};

  if (ctx?.plannerMessage) {
    rows.push({ label: "Planner chat", value: ctx.plannerMessage });
  }

  if (deal.travelStyle) {
    rows.push({ label: "Travel style", value: deal.travelStyle });
  }
  if (deal.duration) {
    rows.push({ label: "Duration band", value: deal.duration });
  }

  const days = deal.itineraryDayCount ?? ctx?.dayCount ?? ctx?.slots?.dayCount;
  if (days && days > 0) {
    rows.push({ label: "Trip length", value: `${days} days` });
  }

  const travelers = deal.travelers ?? ctx?.slots?.travelers;
  if (travelers && travelers > 0) {
    rows.push({ label: "Travellers", value: String(travelers) });
  }

  const budget = ctx?.slots?.budgetBand;
  if (budget) {
    rows.push({
      label: "Budget",
      value: BUDGET_LABELS[budget] ?? budget,
    });
  }

  if (ctx?.slots?.month) {
    rows.push({ label: "When", value: ctx.slots.month });
  }

  const start = deal.departureDate ?? ctx?.slots?.startDate;
  if (start) {
    rows.push({ label: "Start date", value: start });
  }

  if (ctx?.slots?.originCity) {
    rows.push({ label: "Departing from", value: ctx.slots.originCity });
  }

  if (ctx?.slots?.vibeId) {
    rows.push({
      label: "Vibe",
      value: ctx.slots.vibeId.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    });
  }

  if (ctx?.userNotes) {
    rows.push({ label: "Customer notes", value: ctx.userNotes });
  }

  return rows;
}

export function showPlannerTripSection(deal: DealRecord): boolean {
  return (
    deal.sourceType === "inquiry" &&
    (hasTripContext(deal.tripContext) ||
      Boolean(deal.travelers) ||
      Boolean(deal.departureDate) ||
      Boolean(deal.notes?.trim()))
  );
}

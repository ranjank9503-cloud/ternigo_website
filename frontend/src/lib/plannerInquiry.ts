import type { InquiryDestination } from "@/lib/api";
import type { PlannerCandidate, PlannerSlots } from "@/lib/plannerApi";
import { BUDGET_LABELS } from "@/components/planner/plannerLabels";

export function resolveInquiryDestinationName(
  slots: PlannerSlots,
  candidates: PlannerCandidate[],
  inquiryDestinations: InquiryDestination[],
): string | undefined {
  const slug = slots.packageSlug?.toLowerCase();
  if (!slug) return undefined;

  const fromCatalog = inquiryDestinations.find(
    (d) => d.slug === slug || d.destinationSlug === slug,
  );
  if (fromCatalog) return fromCatalog.name;

  const candidate = candidates.find((c) => c.packageSlug === slug);
  if (candidate?.inquiryName) {
    const match = inquiryDestinations.find((d) => d.name === candidate.inquiryName);
    if (match) return match.name;
  }

  return undefined;
}

export function inquiryDurationForPlanner(
  slots: PlannerSlots,
  catalogDurations: string[],
  dayCount?: number,
): string {
  if (slots.durationLabel && catalogDurations.includes(slots.durationLabel)) {
    return slots.durationLabel;
  }
  const days = dayCount ?? slots.dayCount ?? 6;
  if (days <= 7) {
    return catalogDurations.find((d) => d.includes("5")) ?? catalogDurations[0] ?? "5 - 7 Days";
  }
  if (days <= 12) {
    return catalogDurations.find((d) => d.includes("8")) ?? catalogDurations[1] ?? "8 - 12 Days";
  }
  return (
    catalogDurations.find((d) => d.includes("14")) ??
    catalogDurations[catalogDurations.length - 1] ??
    "14+ Days"
  );
}

export function inquiryTravelStyleForPlanner(
  slots: PlannerSlots,
  travelStyles: string[],
): string {
  if (slots.travelStyle && travelStyles.includes(slots.travelStyle)) {
    return slots.travelStyle;
  }
  return travelStyles[0] ?? "Experience Seeker";
}

export type PlannerTripContext = {
  source: "planner";
  plannerMessage?: string;
  userNotes?: string;
  dayCount?: number;
  slots: PlannerSlots;
};

export function buildPlannerTripContext(
  slots: PlannerSlots,
  userNotes: string,
  dayCount?: number,
): PlannerTripContext {
  const trimmedNotes = userNotes.trim();
  const days = dayCount ?? slots.dayCount;
  return {
    source: "planner",
    plannerMessage: slots.initialMessage?.trim() || undefined,
    userNotes: trimmedNotes || undefined,
    dayCount: days && days > 0 ? days : undefined,
    slots: {
      packageSlug: slots.packageSlug,
      destinationSlug: slots.destinationSlug,
      dayCount: slots.dayCount,
      durationLabel: slots.durationLabel,
      travelStyle: slots.travelStyle,
      startDate: slots.startDate,
      vibeId: slots.vibeId,
      originCity: slots.originCity,
      travelers: slots.travelers,
      budgetBand: slots.budgetBand,
      month: slots.month,
      initialMessage: slots.initialMessage,
    },
  };
}

export function plannerEnquiryNotes(
  slots: PlannerSlots,
  userNotes: string,
  dayCount?: number,
): string {
  const lines = [
    slots.initialMessage ? `Planner: ${slots.initialMessage}` : null,
    slots.packageSlug ? `Package: ${slots.packageSlug}` : null,
    dayCount ? `Duration: ${dayCount} days` : null,
    slots.travelers ? `Travellers: ${slots.travelers}` : null,
    slots.budgetBand ? `Budget: ${BUDGET_LABELS[slots.budgetBand] ?? slots.budgetBand}` : null,
    slots.month ? `When: ${slots.month}` : null,
    slots.startDate ? `Start: ${slots.startDate}` : null,
    userNotes.trim() || null,
  ].filter(Boolean);
  return lines.join("\n");
}

import type { ItineraryTemplate } from "@/lib/adminApi";
import type { ItineraryActivity } from "@/lib/api";
import { durationLabelForDayCount, durationToDayCount } from "@/lib/duration";
import { isItineraryHotelActivity } from "@/lib/itineraryActivityKind";

export type ItineraryValidationIssue = {
  id: string;
  severity: "warning" | "error";
  message: string;
  dayIndex?: number;
};

function isHotelActivity(activity: ItineraryActivity) {
  return isItineraryHotelActivity(activity);
}

function activityHasContent(activity: ItineraryActivity) {
  if (activity.leisure) return true;
  return Boolean(activity.title.trim() || (activity.description ?? "").trim());
}

export function validateItineraryTemplate(
  template: ItineraryTemplate,
  options?: {
    durationLabel?: string;
    heroImage?: string;
  },
): ItineraryValidationIssue[] {
  const issues: ItineraryValidationIssue[] = [];
  const days = template.days;
  const segments = template.segments ?? [];

  if (days.length === 0) {
    issues.push({
      id: "no-days",
      severity: "error",
      message: "Add at least one day to the itinerary.",
    });
  }

  const durationLabel = options?.durationLabel?.trim() ?? "";
  if (durationLabel && days.length > 0) {
    const expected = durationToDayCount(durationLabel);
    if (expected !== days.length) {
      issues.push({
        id: "duration-mismatch",
        severity: "warning",
        message: `Package duration implies ${expected} day(s), but ${days.length} day(s) are planned.`,
      });
    }
  }

  if (!(options?.heroImage ?? "").trim()) {
    issues.push({
      id: "no-hero",
      severity: "warning",
      message: "Add a cover hero image on the trip panel.",
    });
  }

  days.forEach((day, dayIndex) => {
    if (!day.title.trim()) {
      issues.push({
        id: `day-${dayIndex}-title`,
        severity: "warning",
        message: `Day ${dayIndex + 1} is missing a title.`,
        dayIndex,
      });
    }

    day.activities.forEach((activity, actIndex) => {
      if (!activity.leisure && !activity.title.trim()) {
        issues.push({
          id: `day-${dayIndex}-act-${actIndex}-title`,
          severity: "warning",
          message: `Day ${dayIndex + 1}: activity ${actIndex + 1} has no title.`,
          dayIndex,
        });
      }
      if (
        (activity.inclusion ?? "included") === "optional" &&
        activityHasContent(activity) &&
        (activity.price === undefined || activity.price <= 0)
      ) {
        issues.push({
          id: `day-${dayIndex}-act-${actIndex}-price`,
          severity: "warning",
          message: `Day ${dayIndex + 1}: optional add-on “${activity.title.trim() || "Untitled"}” needs a price.`,
          dayIndex,
        });
      }
    });

    const hasHotel = day.activities.some(isHotelActivity);
    if (!hasHotel && day.activities.some(activityHasContent)) {
      issues.push({
        id: `day-${dayIndex}-no-hotel`,
        severity: "warning",
        message: `Day ${dayIndex + 1} has activities but no hotel/stay.`,
        dayIndex,
      });
    }
  });

  if (segments.length > 0) {
    const counts = new Map<string, number>();
    for (const day of days) {
      if (day.segmentId) {
        counts.set(day.segmentId, (counts.get(day.segmentId) ?? 0) + 1);
      }
    }
    for (const segment of segments) {
      const assigned = counts.get(segment.id) ?? 0;
      if (assigned !== segment.nights) {
        issues.push({
          id: `segment-${segment.id}`,
          severity: "warning",
          message: `Location “${segment.locationName || "Untitled"}”: ${segment.nights} night(s) in block, ${assigned} day(s) assigned.`,
        });
      }
    }
  }

  return issues;
}

export function suggestedDurationLabel(dayCount: number): string {
  return durationLabelForDayCount(dayCount);
}

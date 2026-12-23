import type { ItineraryTemplate } from "@/lib/adminApi";

export function cloneItineraryTemplate(source: ItineraryTemplate): ItineraryTemplate {
  return {
    days: source.days.map((day) => ({
      ...day,
      activities: day.activities.map((activity) => ({
        ...activity,
        gallery: activity.gallery ? [...activity.gallery] : undefined,
        activityDetails: activity.activityDetails
          ? { ...activity.activityDetails }
          : undefined,
      })),
      gallery: day.gallery ? [...day.gallery] : undefined,
    })),
    segments: (source.segments ?? []).map((segment) => ({ ...segment })),
    route: (source.route ?? []).map((stop) => ({ ...stop })),
    tripIncludes: source.tripIncludes ?? "",
    tripExcludes: source.tripExcludes ?? "",
  };
}

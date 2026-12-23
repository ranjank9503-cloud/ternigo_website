import type {
  ItinerarySegment,
  ItineraryRouteStop,
  ItineraryTemplate,
  ItineraryTemplateDay,
} from "@/lib/adminApi";
import type { ItineraryDay } from "@/lib/api";

export type RawItineraryTemplateEntry = ItineraryTemplateDay[] | ItineraryTemplate;

/** Map admin template days to the shape used on the customer booking itinerary. */
export function templateDaysToItineraryDays(days: ItineraryTemplateDay[]): ItineraryDay[] {
  return days.map((day, index) => ({
    dayNumber: index + 1,
    title: day.title,
    summary: day.summary ?? "",
    segmentId: day.segmentId,
    image: day.image,
    gallery: day.gallery,
    activities: day.activities,
    customRequests: [],
  }));
}

export function parseItineraryTemplate(raw: RawItineraryTemplateEntry | undefined): ItineraryTemplate {
  if (!raw) {
    return { days: [], segments: [], route: [], tripIncludes: "", tripExcludes: "", tripNotes: "" };
  }
  if (Array.isArray(raw)) {
    return { days: raw, segments: [], route: [], tripIncludes: "", tripExcludes: "", tripNotes: "" };
  }
  return {
    days: raw.days ?? [],
    segments: raw.segments ?? [],
    route: ensureRouteStopIds(raw.route ?? []),
    tripIncludes: raw.tripIncludes ?? "",
    tripExcludes: raw.tripExcludes ?? "",
    tripNotes: raw.tripNotes ?? "",
  };
}

export function emptySegment(): ItinerarySegment {
  return {
    id: `seg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    locationName: "",
    nights: 1,
  };
}

export function newRouteStopId() {
  return `route-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function ensureRouteStopIds(route: ItineraryRouteStop[]): ItineraryRouteStop[] {
  return route.map((stop) =>
    stop.id?.trim() ? stop : { ...stop, id: newRouteStopId() },
  );
}

export function emptyRouteStop(): ItineraryRouteStop {
  return { id: newRouteStopId(), label: "" };
}

export type SegmentBlock = {
  segment: ItinerarySegment;
  days: { day: import("@/lib/api").ItineraryDay; index: number }[];
};

export function groupDaysBySegment(
  days: import("@/lib/api").ItineraryDay[],
  segments: ItinerarySegment[],
): SegmentBlock[] {
  if (!segments.length) {
    return [
      {
        segment: { id: "default", locationName: "Your journey", nights: days.length },
        days: days.map((day, index) => ({ day, index })),
      },
    ];
  }

  const byId = new Map(segments.map((s) => [s.id, s]));
  const blocks: SegmentBlock[] = [];
  let currentId: string | undefined;
  let currentBlock: SegmentBlock | null = null;

  days.forEach((day, index) => {
    const segId = day.segmentId && byId.has(day.segmentId) ? day.segmentId : segments[0]?.id;
    const segment = (segId && byId.get(segId)) || segments[0];
    if (!segment) return;

    if (segId !== currentId || !currentBlock) {
      currentId = segId;
      currentBlock = { segment, days: [] };
      blocks.push(currentBlock);
    }
    currentBlock.days.push({ day, index });
  });

  return blocks;
}

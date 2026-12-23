import type { ItineraryDay } from "@/lib/api";
import { formatItineraryDate } from "@/lib/itineraryDates";

type ItineraryReviewListProps = {
  days: ItineraryDay[];
};

export default function ItineraryReviewList({ days }: ItineraryReviewListProps) {
  return (
    <div className="mt-8 border-t border-slate-100 pt-6">
      <h3 className="mb-4 text-sm font-bold tracking-wider text-slate-500 uppercase">
        Itinerary at a glance
      </h3>
      <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
        {days.map((day, index) => {
          const { headline } = formatItineraryDate(day.date, day.dayNumber);
          return (
            <li
              key={day.dayNumber}
              className="motion-safe:animate-fade-in-up flex gap-3 rounded-xl bg-arctic px-3 py-2.5 text-sm"
              style={{ animationDelay: `${index * 40}ms` }}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ocean text-xs font-bold text-white">
                {day.dayNumber}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ocean">{day.title}</p>
                <p className="text-xs text-slate-500">{headline}</p>
                {day.customRequests.length > 0 && (
                  <p className="mt-0.5 text-xs text-sky-blue">
                    {day.customRequests.length} custom request
                    {day.customRequests.length === 1 ? "" : "s"}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

"use client";

import FadeIn from "@/components/motion/FadeIn";
import type { BookingRecord } from "@/lib/api";
import { formatItineraryDate, formatTripDateRange } from "@/lib/itineraryDates";

function travelerBookingStatusLabel(status: string): string {
  const key = String(status ?? "").trim().toLowerCase();
  if (key === "confirmed") return "Confirmed";
  if (key === "cancelled") return "Cancelled";
  return "Waiting for Ternigo";
}

type BookingConfirmedDetailsProps = {
  booking: BookingRecord;
};

export default function BookingConfirmedDetails({ booking }: BookingConfirmedDetailsProps) {
  const range = booking.startDate
    ? formatTripDateRange(booking.startDate, booking.days.length)
    : null;

  return (
    <div className="space-y-6 text-left">
      <FadeIn>
        <div className="rounded-2xl border border-slate-100 bg-white p-6 text-sm shadow-lg shadow-sky-blue/5">
          <dl className="grid grid-cols-2 gap-4">
            <div>
              <dt className="text-slate-500">Package</dt>
              <dd className="font-semibold text-ocean">{booking.destinationName}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Status</dt>
              <dd className="font-semibold text-ocean">{travelerBookingStatusLabel(booking.status)}</dd>
            </div>
            {range && (
              <div className="col-span-2">
                <dt className="text-slate-500">Travel dates</dt>
                <dd className="font-semibold text-ocean">{range}</dd>
              </div>
            )}
            <div>
              <dt className="text-slate-500">Travel style</dt>
              <dd className="font-semibold text-ocean">{booking.travelStyle}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Duration</dt>
              <dd className="font-semibold text-ocean">{booking.duration}</dd>
            </div>
          </dl>
        </div>
      </FadeIn>

      <FadeIn delayMs={120}>
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-bold tracking-wider text-slate-500 uppercase">
            Your dated itinerary
          </h2>
          <ul className="space-y-3">
            {booking.days.map((day, index) => {
              const { headline } = formatItineraryDate(day.date, day.dayNumber);
              return (
                <li
                  key={day.dayNumber}
                  className="motion-safe:animate-fade-in-up flex gap-3 rounded-xl bg-arctic p-3"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ocean text-xs font-bold text-white">
                    {day.dayNumber}
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-coral">{headline}</p>
                    <p className="font-semibold text-ocean">{day.title}</p>
                    {day.customRequests.length > 0 && (
                      <p className="mt-1 text-xs text-sky-blue">
                        {day.customRequests.join(" · ")}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </FadeIn>
    </div>
  );
}

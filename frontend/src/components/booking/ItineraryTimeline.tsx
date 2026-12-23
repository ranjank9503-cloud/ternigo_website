"use client";

import { useState } from "react";
import type { ItineraryActivity, ItineraryDay } from "@/lib/api";
import { formatItineraryDate } from "@/lib/itineraryDates";
import { MEAL_TYPE_LABELS } from "@/lib/itineraryMeta";

type ItineraryTimelineProps = {
  days: ItineraryDay[];
  onChange: (days: ItineraryDay[]) => void;
};

export default function ItineraryTimeline({ days, onChange }: ItineraryTimelineProps) {
  const [drafts, setDrafts] = useState<Record<number, string>>({});

  function addRequest(dayNumber: number) {
    const text = (drafts[dayNumber] ?? "").trim();
    if (!text) return;

    onChange(
      days.map((day) =>
        day.dayNumber === dayNumber
          ? { ...day, customRequests: [...day.customRequests, text] }
          : day,
      ),
    );
    setDrafts((prev) => ({ ...prev, [dayNumber]: "" }));
  }

  function removeRequest(dayNumber: number, index: number) {
    onChange(
      days.map((day) =>
        day.dayNumber === dayNumber
          ? {
              ...day,
              customRequests: day.customRequests.filter((_, i) => i !== index),
            }
          : day,
      ),
    );
  }

  function toggleAddOn(dayNumber: number, activityIndex: number, selected: boolean) {
    onChange(
      days.map((day) => {
        if (day.dayNumber !== dayNumber) return day;
        return {
          ...day,
          activities: day.activities.map((activity, i) =>
            i === activityIndex ? { ...activity, selected } : activity,
          ),
        };
      }),
    );
  }

  function renderActivityRow(day: ItineraryDay, activity: ItineraryActivity, activityIndex: number) {
    const isOptional = activity.inclusion === "optional";
    const mealLabel = activity.mealType ? MEAL_TYPE_LABELS[activity.mealType] : null;

    if (isOptional) {
      return (
        <li
          key={`${day.dayNumber}-${activityIndex}`}
          className="flex gap-3 rounded-xl border border-dashed border-coral/30 bg-white px-3 py-2.5 text-sm text-slate-700"
        >
          <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={activity.selected === true}
              onChange={(e) => toggleAddOn(day.dayNumber, activityIndex, e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-coral focus:ring-coral/30"
            />
            <span className="min-w-0 flex-1">
              <span className="mb-1 inline-block rounded-full bg-coral/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-coral">
                Optional add-on
              </span>
              {mealLabel ? (
                <span className="ml-2 text-xs font-semibold text-sky-blue">{mealLabel}</span>
              ) : null}
              <span className="mt-1 block">{activity.title}</span>
              {activity.time ? (
                <span className="mt-1 block text-xs text-slate-500">{activity.time}</span>
              ) : null}
            </span>
          </label>
        </li>
      );
    }

    return (
      <li
        key={`${day.dayNumber}-${activityIndex}`}
        className="flex gap-3 rounded-xl border border-transparent bg-arctic px-3 py-2.5 text-sm text-slate-700 transition-colors group-hover:border-sky-blue/10"
      >
        {activity.time && (
          <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 text-xs font-semibold text-sky-blue shadow-sm">
            {activity.time}
          </span>
        )}
        <span className="min-w-0 flex-1">
          {mealLabel ? (
            <span className="mr-2 text-xs font-semibold text-sky-blue">{mealLabel}</span>
          ) : null}
          {activity.title}
        </span>
      </li>
    );
  }

  const totalDays = days.length;

  return (
    <div className="relative space-y-8 before:absolute before:top-3 before:bottom-3 before:left-[1.35rem] before:w-0.5 before:bg-gradient-to-b before:from-sky-blue/40 before:via-coral/30 before:to-sky-blue/40 motion-safe:before:animate-shimmer-y">
      {days.map((day, index) => {
        const { headline, subline } = formatItineraryDate(day.date, day.dayNumber);

        return (
          <article
            key={day.dayNumber}
            className="motion-safe:animate-fade-in-up relative pl-14"
            style={{ animationDelay: `${index * 70}ms` }}
          >
            <span
              className="absolute left-0 z-10 flex h-11 w-11 flex-col items-center justify-center rounded-2xl bg-ocean text-white shadow-lg shadow-ocean/25 ring-4 ring-arctic transition-transform motion-safe:hover:scale-105"
            >
              <span className="text-[10px] font-medium text-sky-blue leading-none">Day</span>
              <span className="text-sm font-bold leading-tight">{day.dayNumber}</span>
            </span>

            <div className="group rounded-2xl border border-slate-100 bg-white p-6 shadow-sm transition-all motion-safe:hover:-translate-y-0.5 motion-safe:hover:shadow-lg motion-safe:hover:shadow-sky-blue/10">
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-coral/10 px-3 py-1 text-xs font-bold text-coral">
                      Day {day.dayNumber} of {totalDays}
                    </span>
                    {day.date && (
                      <span className="rounded-full bg-sky-blue/10 px-3 py-1 text-xs font-semibold text-sky-blue">
                        {subline || day.date}
                      </span>
                    )}
                  </div>
                  <p className="text-base font-bold text-ocean sm:text-lg">{headline}</p>
                  <h3 className="mt-1 text-lg font-extrabold text-ocean sm:text-xl">{day.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{day.summary}</p>
                </div>
              </div>

              <ul className="mb-6 space-y-2">
                {day.activities.map((activity, activityIndex) =>
                  renderActivityRow(day, activity, activityIndex),
                )}
              </ul>

              <div className="rounded-xl bg-gradient-to-br from-arctic to-white p-4 ring-1 ring-slate-100">
                <p className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Your requests for this day
                </p>
                {day.customRequests.length > 0 && (
                  <ul className="mb-3 space-y-2">
                    {day.customRequests.map((request, reqIndex) => (
                      <li
                        key={`${day.dayNumber}-req-${reqIndex}`}
                        className="motion-safe:animate-scale-in flex items-start justify-between gap-3 rounded-xl border border-sky-blue/20 bg-sky-blue/5 px-3 py-2 text-sm text-ocean"
                      >
                        <span>{request}</span>
                        <button
                          type="button"
                          onClick={() => removeRequest(day.dayNumber, reqIndex)}
                          className="shrink-0 text-xs font-semibold text-coral transition-colors hover:text-coral-hover"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={drafts[day.dayNumber] ?? ""}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [day.dayNumber]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addRequest(day.dayNumber);
                      }
                    }}
                    placeholder="e.g. Vegetarian dinner, spa slot, late checkout…"
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-ocean transition-shadow focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                  />
                  <button
                    type="button"
                    onClick={() => addRequest(day.dayNumber)}
                    className="rounded-xl bg-ocean px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-ocean-light hover:shadow-md active:scale-[0.98]"
                  >
                    Add request
                  </button>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

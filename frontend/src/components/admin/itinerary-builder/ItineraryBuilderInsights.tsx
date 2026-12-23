"use client";

import type { CatalogPlace, ItineraryLibraryItem, ItineraryTemplate, PropertyProfile } from "@/lib/adminApi";
import type { ItineraryActivity, ItineraryMealType } from "@/lib/api";
import { LIBRARY_TYPE_LABELS, MEAL_TYPE_LABELS } from "@/lib/itineraryMeta";
import { mediaSrc } from "@/lib/media";
import { formatInr } from "@/lib/pricing";
import { validateItineraryTemplate } from "@/lib/itineraryBuilderValidation";
import { isItineraryHotelActivity } from "@/lib/itineraryActivityKind";
import { useMemo, useState } from "react";
import ItineraryCustomerPreviewModal from "@/components/admin/itinerary-builder/ItineraryCustomerPreviewModal";

function countMeals(days: ItineraryTemplate["days"]) {
  const set = new Set<ItineraryMealType>();
  for (const day of days) {
    for (const act of day.activities) {
      if (act.mealType) set.add(act.mealType);
    }
  }
  return set.size;
}

function activityCount(days: ItineraryTemplate["days"]) {
  return days.reduce((n, d) => n + d.activities.filter((a) => a.title.trim() || a.leisure).length, 0);
}

function hotelNames(days: ItineraryTemplate["days"]) {
  const names = new Set<string>();
  for (const day of days) {
    for (const act of day.activities) {
      if (isItineraryHotelActivity(act) && act.title.trim()) names.add(act.title.trim());
    }
  }
  return [...names];
}

type Props = {
  title: string;
  template: ItineraryTemplate;
  library: ItineraryLibraryItem[];
  heroImage?: string;
  durationLabel?: string;
  packagePrice?: number;
  packagePriceBasis?: CatalogPlace["packagePriceBasis"];
  packagePriceSource?: CatalogPlace["packagePriceSource"];
  destinationSlug?: string;
  propertyProfiles?: PropertyProfile[];
  selectedDayIndex: number;
  onSelectedDayChange: (index: number) => void;
  onQuickAdd: (item: ItineraryLibraryItem) => void;
  onScrollToDay?: (dayIndex: number) => void;
  onSuggestDuration?: (dayCount: number) => void;
};

export default function ItineraryBuilderInsights({
  title,
  template,
  library,
  heroImage,
  durationLabel,
  packagePrice,
  packagePriceBasis,
  packagePriceSource,
  destinationSlug,
  propertyProfiles,
  selectedDayIndex,
  onSelectedDayChange,
  onQuickAdd,
  onScrollToDay,
  onSuggestDuration,
}: Props) {
  const [query, setQuery] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const days = template.days;
  const validationIssues = useMemo(
    () =>
      validateItineraryTemplate(template, {
        durationLabel,
        heroImage,
      }),
    [template, durationLabel, heroImage],
  );
  const hotels = hotelNames(days);
  const quickItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = library.filter(
      (item) =>
        item.type === "activity" ||
        item.type === "place" ||
        item.type === "restaurant" ||
        item.type === "hotel",
    );
    if (!q) return pool.slice(0, 12);
    return pool
      .filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          (item.location?.toLowerCase().includes(q) ?? false),
      )
      .slice(0, 20);
  }, [library, query]);

  const hero = mediaSrc(heroImage || days[0]?.image);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <p className="border-b border-slate-100 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Live preview
        </p>
        <div className="p-4">
          <div className="overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
            {hero ? (
              <div
                className="h-28 bg-cover bg-center"
                style={{ backgroundImage: `url(${hero})` }}
                role="img"
                aria-label=""
              />
            ) : (
              <div className="flex h-28 items-center justify-center text-xs text-slate-400">
                Add a cover or day photo
              </div>
            )}
            <div className="p-3">
              <p className="font-display text-lg font-semibold text-ocean line-clamp-2">{title}</p>
              <p className="mt-1 text-xs text-slate-500">
                {days.length} day{days.length === 1 ? "" : "s"}
                {durationLabel ? ` · ${durationLabel}` : ""}
              </p>
              <p className="mt-2 text-[10px] text-slate-400">
                Edit day titles in the builder column (Day title on each day card).
              </p>
              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                {days.slice(0, 3).map((day, i) => (
                  <li key={i} className="truncate">
                    <span className="font-medium text-slate-500">D{i + 1}</span> {day.title}
                  </li>
                ))}
                {days.length > 3 ? (
                  <li className="text-slate-400">+{days.length - 3} more days</li>
                ) : null}
              </ul>
            </div>
          </div>
          <button
            type="button"
            disabled={days.length === 0}
            onClick={() => setPreviewOpen(true)}
            className="mt-3 block w-full rounded-lg bg-forest py-2.5 text-center text-xs font-semibold text-white hover:bg-forest-light disabled:cursor-not-allowed disabled:opacity-40"
          >
            Full preview
          </button>
        </div>
      </div>

      <ItineraryCustomerPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        template={template}
        durationLabel={durationLabel}
        packagePrice={packagePrice}
        packagePriceBasis={packagePriceBasis}
        tripTitle={title}
        destinationSlug={destinationSlug}
        propertyProfiles={propertyProfiles}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Ready to publish
        </p>
        {validationIssues.length === 0 ? (
          <p className="mt-2 text-sm text-emerald-700">No issues detected.</p>
        ) : (
          <ul className="mt-3 max-h-48 space-y-2 overflow-y-auto text-xs">
            {validationIssues.map((issue) => (
              <li
                key={issue.id}
                className={`flex items-start justify-between gap-2 rounded-lg px-2 py-1.5 ${
                  issue.severity === "error"
                    ? "bg-red-50 text-red-800"
                    : "bg-amber-50 text-amber-900"
                }`}
              >
                <span>{issue.message}</span>
                {issue.dayIndex !== undefined && onScrollToDay ? (
                  <button
                    type="button"
                    onClick={() => onScrollToDay(issue.dayIndex!)}
                    className="shrink-0 font-semibold underline"
                  >
                    Go
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {days.length > 0 && onSuggestDuration ? (
          <button
            type="button"
            onClick={() => onSuggestDuration(days.length)}
            className="mt-3 text-xs font-medium text-sky-800 hover:underline"
          >
            Set package duration from itinerary ({days.length} day
            {days.length === 1 ? "" : "s"})
          </button>
        ) : null}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Itinerary summary
        </p>
        <dl className="mt-3 space-y-2.5 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Days planned</dt>
            <dd className="font-medium text-ocean">{days.length}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Activities</dt>
            <dd className="font-medium text-ocean">{activityCount(days)}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Hotels</dt>
            <dd className="max-w-[10rem] truncate text-right font-medium text-ocean">
              {hotels.length ? hotels.join(", ") : "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Meal types</dt>
            <dd className="font-medium text-ocean">{countMeals(days)}</dd>
          </div>
          {packagePrice !== undefined && packagePrice > 0 ? (
            <div className="flex justify-between gap-2 border-t border-slate-100 pt-2">
              <dt className="text-slate-500">
                Est. base
                {packagePriceSource === "itinerary" ? " (from itinerary)" : ""}
              </dt>
              <dd className="font-semibold text-forest">{formatInr(packagePrice)}</dd>
            </div>
          ) : packagePriceSource === "itinerary" ? (
            <p className="border-t border-slate-100 pt-2 text-xs text-amber-800">
              Add prices on included stays and activities to compute the package total.
            </p>
          ) : null}
        </dl>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Quick add activity
        </p>
        {days.length > 0 ? (
          <label className="mt-3 block text-xs text-slate-500">
            Add to day
            <select
              value={selectedDayIndex}
              onChange={(e) => onSelectedDayChange(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm text-ocean"
            >
              {days.map((day, i) => (
                <option key={i} value={i}>
                  Day {i + 1}: {day.title}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="mt-2 text-xs text-slate-400">Add a day first.</p>
        )}
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search library…"
          className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto">
          {quickItems.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-2"
            >
              {item.imageUrl ? (
                <div
                  className="h-10 w-10 shrink-0 rounded-lg bg-cover bg-center"
                  style={{ backgroundImage: `url(${mediaSrc(item.imageUrl)})` }}
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-[10px] text-slate-400">
                  {LIBRARY_TYPE_LABELS[item.type].slice(0, 1)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-ocean">{item.name}</p>
                <p className="truncate text-[10px] text-slate-500">
                  {item.defaultTime || "Morning"}
                  {item.mealType ? ` · ${MEAL_TYPE_LABELS[item.mealType]}` : ""}
                </p>
              </div>
              <button
                type="button"
                disabled={days.length === 0}
                onClick={() => onQuickAdd(item)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest text-lg leading-none text-white hover:bg-forest-light disabled:opacity-40"
                aria-label={`Add ${item.name}`}
              >
                +
              </button>
            </li>
          ))}
          {quickItems.length === 0 ? (
            <li className="text-xs text-slate-400">No matching library items.</li>
          ) : null}
        </ul>
      </div>
    </div>
  );
}

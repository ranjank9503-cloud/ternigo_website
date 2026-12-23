"use client";

import {
  buildMealPlanPickerOptions,
  type MealPlanPickerOption,
} from "@/lib/mealPlanPicker";
import type { HotelRoomOption } from "@/lib/hotelStayOptions";

type Props = {
  rooms: HotelRoomOption[];
  roomTypeName?: string;
  value?: string;
  onChange: (plan: string | undefined) => void;
  label?: string;
  hint?: string;
  variant?: "admin" | "customer";
};

export default function MealPlanPicker({
  rooms,
  roomTypeName,
  value,
  onChange,
  label = "Meal plan",
  hint,
  variant = "admin",
}: Props) {
  const options: MealPlanPickerOption[] = buildMealPlanPickerOptions(rooms, roomTypeName);
  const hasHotelData = rooms.length > 0;
  const anyConfigured = options.some((o) => o.configured);
  const isCustomer = variant === "customer";

  return (
    <div>
      <p
        className={
          isCustomer
            ? "text-[10px] font-bold uppercase tracking-wider text-stone-400"
            : "text-xs font-medium text-slate-600"
        }
      >
        {label}
      </p>
      {hint ? (
        <p className={`mt-0.5 ${isCustomer ? "text-[11px] text-stone-500" : "text-[11px] text-slate-400"}`}>
          {hint}
        </p>
      ) : null}
      {!hasHotelData && variant === "admin" ? (
        <p className="mt-2 text-[11px] text-slate-400">
          Pick a hotel from the library to see which plans are configured at the property.
        </p>
      ) : hasHotelData && !roomTypeName && variant === "admin" ? (
        <p className="mt-2 text-[11px] text-slate-400">
          Select a room type to highlight hotel-configured plans.
        </p>
      ) : hasHotelData && roomTypeName && !anyConfigured && variant === "admin" ? (
        <p className="mt-2 text-[11px] text-amber-800">
          No meal plans on this room in Hotels &amp; resorts — you can still pick a standard plan below.
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map(({ plan, configured }) => {
          const selected = value === plan;
          return (
            <button
              key={plan}
              type="button"
              title={
                !configured && hasHotelData
                  ? "Not configured on this room — custom for this itinerary"
                  : selected
                    ? "Selected"
                    : undefined
              }
              onClick={() => onChange(selected ? undefined : plan)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                selected
                  ? isCustomer
                    ? "border-forest bg-forest text-white"
                    : "border-forest bg-forest/10 text-forest"
                  : configured
                    ? isCustomer
                      ? "border-stone-200 bg-white text-stone-700 hover:border-forest/40"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    : isCustomer
                      ? "border-dashed border-stone-300 bg-stone-50 text-stone-600 hover:border-forest/40"
                      : "border-dashed border-slate-200 bg-slate-50/80 text-slate-600 hover:border-slate-300"
              }`}
            >
              {plan}
            </button>
          );
        })}
      </div>
    </div>
  );
}

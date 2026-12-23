"use client";

import {
  ADMIN_TIME_CUSTOM,
  adminTimePresetOptions,
  adminTimeSelectValue,
  slotForPresetLabel,
} from "@/lib/adminTimePresets";
import type { ItineraryTimeSlot } from "@/lib/api";
import { inferTimeSlotFromLabel } from "@/lib/timeSlotInfer";
import {
  inputValueToTimeLabel,
  isClockTimeLabel,
  timeLabelToInputValue,
} from "@/lib/timeFormat";
import { TIME_SLOT_LABELS } from "@/lib/itineraryMeta";

type Props = {
  time: string;
  timeSlot?: ItineraryTimeSlot;
  onChange: (patch: { time: string; timeSlot?: ItineraryTimeSlot }) => void;
  compact?: boolean;
  showStructuredSlot?: boolean;
};

export default function AdminTimeField({
  time,
  timeSlot,
  onChange,
  compact,
  showStructuredSlot = true,
}: Props) {
  const selectValue = adminTimeSelectValue(time);
  const showCustom = selectValue === ADMIN_TIME_CUSTOM;
  const clockInput = timeLabelToInputValue(time);

  const inputClass = compact
    ? "mt-0.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
    : "mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm";

  const groups = ["Part of day", "Clock time", "Other"] as const;
  const options = adminTimePresetOptions();

  function applyTimeLabel(nextTime: string) {
    const fromPreset = slotForPresetLabel(nextTime);
    const slot = fromPreset ?? inferTimeSlotFromLabel(nextTime) ?? timeSlot;
    onChange({ time: nextTime, ...(slot ? { timeSlot: slot } : {}) });
  }

  return (
    <div className="space-y-2">
      <label className="block text-xs text-slate-500">
        Time
        <select
          value={selectValue}
          onChange={(e) => {
            const v = e.target.value;
            if (v === ADMIN_TIME_CUSTOM) {
              if (!time.trim()) applyTimeLabel("Morning");
              return;
            }
            applyTimeLabel(v);
          }}
          className={inputClass}
        >
          {groups.map((group) => (
            <optgroup key={group} label={group}>
              {options
                .filter((o) => o.group === group)
                .map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>

      <label className="block text-xs text-slate-500">
        Exact time
        <input
          type="time"
          value={clockInput}
          onChange={(e) => {
            const v = e.target.value;
            if (!v) return;
            applyTimeLabel(inputValueToTimeLabel(v));
          }}
          className={inputClass}
        />
      </label>

      {showCustom ? (
        <label className="block text-xs text-slate-500">
          Custom label (shown to travellers)
          <input
            value={time}
            onChange={(e) => applyTimeLabel(e.target.value)}
            placeholder="e.g. After breakfast"
            className={inputClass}
          />
        </label>
      ) : isClockTimeLabel(time) ? (
        <p className="text-[11px] text-slate-400">Displayed as: {time}</p>
      ) : null}

      {showStructuredSlot ? (
        <label className="block text-xs text-slate-500">
          Booking timeline slot
          <select
            value={timeSlot ?? ""}
            onChange={(e) =>
              onChange({
                time,
                timeSlot: (e.target.value || undefined) as ItineraryTimeSlot | undefined,
              })
            }
            className={inputClass}
          >
            <option value="">Infer from time</option>
            {Object.entries(TIME_SLOT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
    </div>
  );
}

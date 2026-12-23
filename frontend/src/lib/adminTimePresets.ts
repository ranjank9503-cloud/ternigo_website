import type { ItineraryTimeSlot } from "@/lib/api";
import { TIME_SLOT_LABELS } from "@/lib/itineraryMeta";
import { inputValueToTimeLabel, isClockTimeLabel, timeLabelToInputValue } from "@/lib/timeFormat";

export const ADMIN_TIME_CUSTOM = "__custom__";

/** Half-hour clock options for dropdowns (stored as 9:00 AM style labels). */
export function buildClockTimePresetLabels(): string[] {
  const out: string[] = [];
  for (let h = 6; h <= 22; h += 1) {
    for (const m of [0, 30]) {
      if (h === 22 && m === 30) break;
      const hhmm = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      out.push(inputValueToTimeLabel(hhmm));
    }
  }
  return out;
}

const CLOCK_PRESETS = buildClockTimePresetLabels();

export function adminTimePresetOptions(): { value: string; label: string; group: string }[] {
  const partOfDay = Object.entries(TIME_SLOT_LABELS).map(([value, label]) => ({
    value: label,
    label,
    group: "Part of day",
    slot: value as ItineraryTimeSlot,
  }));

  const clocks = CLOCK_PRESETS.map((label) => ({
    value: label,
    label,
    group: "Clock time",
    slot: undefined as ItineraryTimeSlot | undefined,
  }));

  return [
    ...partOfDay.map(({ value, label, group }) => ({ value, label, group })),
    ...clocks.map(({ value, label, group }) => ({ value, label, group })),
    { value: ADMIN_TIME_CUSTOM, label: "Custom label…", group: "Other" },
  ];
}

export function adminTimeSelectValue(time: string): string {
  const trimmed = time.trim();
  if (!trimmed) return TIME_SLOT_LABELS.morning;
  const options = adminTimePresetOptions();
  const match = options.find((o) => o.value === trimmed);
  if (match && match.value !== ADMIN_TIME_CUSTOM) return match.value;
  if (isClockTimeLabel(trimmed)) {
    const hhmm = timeLabelToInputValue(trimmed);
    const normalized = inputValueToTimeLabel(hhmm);
    const clockMatch = options.find((o) => o.value === normalized);
    if (clockMatch) return clockMatch.value;
    return ADMIN_TIME_CUSTOM;
  }
  return ADMIN_TIME_CUSTOM;
}

export function slotForPresetLabel(label: string): ItineraryTimeSlot | undefined {
  const entry = Object.entries(TIME_SLOT_LABELS).find(([, l]) => l === label);
  return entry ? (entry[0] as ItineraryTimeSlot) : undefined;
}

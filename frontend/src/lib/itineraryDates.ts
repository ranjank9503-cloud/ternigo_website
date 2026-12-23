export function dayIso(startDate: string, dayNumber: number): string {
  const date = new Date(`${startDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  date.setDate(date.getDate() + (dayNumber - 1));
  return date.toISOString().slice(0, 10);
}

export function withItineraryDates<T extends { dayNumber: number; date?: string }>(
  days: T[],
  startDate: string,
): T[] {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    return days.map((day) => ({ ...day, date: undefined }));
  }
  return days.map((day) => ({
    ...day,
    date: dayIso(startDate, day.dayNumber),
  }));
}

export function formatItineraryDate(iso: string | undefined, dayNumber: number) {
  if (!iso) {
    return { headline: `Day ${dayNumber}`, subline: "Select a start date for calendar dates" };
  }
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) {
    return { headline: `Day ${dayNumber}`, subline: "" };
  }
  return {
    headline: date.toLocaleDateString(undefined, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
    subline: date.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    }),
  };
}

export function formatTripDateRange(startDate: string, totalDays: number) {
  if (!startDate || totalDays < 1) return null;
  const start = new Date(`${startDate}T12:00:00`);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(start);
  end.setDate(end.getDate() + (totalDays - 1));

  const sameYear = start.getFullYear() === end.getFullYear();
  const startStr = start.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  });
  const endStr = end.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `${startStr} – ${endStr}`;
}

export function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

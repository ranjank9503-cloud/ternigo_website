export function durationToDayCount(
  duration: string,
  durationDays?: number,
): number {
  if (durationDays != null && durationDays > 0) {
    return Math.round(durationDays);
  }
  const dayTagged = duration.match(/(\d+)\s*days?/i);
  if (dayTagged) {
    const n = Number.parseInt(dayTagged[1], 10);
    if (!Number.isNaN(n) && n > 0) return n;
  }
  const match = duration.match(/(\d+)/);
  if (match) {
    const n = Number.parseInt(match[1], 10);
    if (!Number.isNaN(n) && n > 0) return n;
  }
  if (duration === "5 - 7 Days") return 6;
  if (duration === "8 - 12 Days") return 10;
  if (duration === "14+ Days") return 14;
  return 6;
}

export function durationLabelForDayCount(dayCount: number): string {
  const n = Math.max(1, Math.round(dayCount));
  return `${n} day${n === 1 ? "" : "s"}`;
}

/** Booking step: use template length when set; otherwise global catalog duration labels. */
export function bookingDurationsForDestination(
  destination: { itineraryDayCount?: number },
  catalogDurations: string[],
): string[] {
  const count = destination.itineraryDayCount;
  if (typeof count === "number" && count > 0) {
    return [durationLabelForDayCount(count)];
  }
  return catalogDurations.length ? [...catalogDurations] : [durationLabelForDayCount(6)];
}

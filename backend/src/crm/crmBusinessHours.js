import { getSiteConfig, setSiteConfig } from "../siteConfig.js";
import { updateCrmAutoAssignConfig } from "../crmAutoAssignConfig.js";

export const SITE_KEY = "crm_business_hours";

export const DEFAULT_CRM_BUSINESS_HOURS = {
  timezone: "Asia/Kolkata",
  officeHours: [
    { id: "weekdays", label: "Mon – Fri", days: [1, 2, 3, 4, 5], start: "09:00", end: "21:00" },
    { id: "saturday", label: "Saturday", days: [6], start: "10:00", end: "18:00" },
  ],
  weekendClosedDays: [0],
  slaBusinessHoursOnly: true,
  travellingIgnoresHours: true,
  skipClosedDaysForDueDates: true,
  quietHours: { start: "21:00", end: "09:00", travellerLocal: true },
  holidays: [
    { date: "2026-01-26", name: "Republic Day", mode: "closed" },
    { date: "2026-03-22", name: "Holi", mode: "closed" },
  ],
};

function mergeHours(raw) {
  if (!raw || typeof raw !== "object") {
    return structuredClone(DEFAULT_CRM_BUSINESS_HOURS);
  }
  return {
    ...DEFAULT_CRM_BUSINESS_HOURS,
    ...raw,
    officeHours: Array.isArray(raw.officeHours)
      ? raw.officeHours
      : DEFAULT_CRM_BUSINESS_HOURS.officeHours,
    holidays: Array.isArray(raw.holidays) ? raw.holidays : DEFAULT_CRM_BUSINESS_HOURS.holidays,
    quietHours: { ...DEFAULT_CRM_BUSINESS_HOURS.quietHours, ...(raw.quietHours ?? {}) },
    weekendClosedDays: Array.isArray(raw.weekendClosedDays)
      ? raw.weekendClosedDays.map(Number)
      : DEFAULT_CRM_BUSINESS_HOURS.weekendClosedDays,
  };
}

export async function getCrmBusinessHours() {
  const stored = await getSiteConfig(SITE_KEY);
  return mergeHours(stored);
}

export async function setCrmBusinessHours(patch) {
  const current = await getCrmBusinessHours();
  const hours = mergeHours({ ...current, ...patch });
  const ok = await setSiteConfig(SITE_KEY, hours);
  if (!ok) return { error: "Database not configured.", status: 503 };

  const primary = hours.officeHours.find((b) => b.days?.includes(1)) ?? hours.officeHours[0];
  await updateCrmAutoAssignConfig({
    availability: {
      enabled: true,
      timezone: hours.timezone,
      shiftStart: primary?.start ?? "09:00",
      shiftEnd: primary?.end ?? "21:00",
      weekendDays: hours.weekendClosedDays ?? [0],
    },
  });

  return { hours };
}

/** @param {Date} [now] */
export function isCrmHolidayClosed(hours, now = new Date()) {
  const cfg = mergeHours(hours);
  const iso = now.toISOString().slice(0, 10);
  const hit = cfg.holidays.find((h) => String(h.date).slice(0, 10) === iso);
  if (!hit) return false;
  return (hit.mode ?? "closed") === "closed";
}

export async function isCrmHolidayClosedNow(now = new Date()) {
  const hours = await getCrmBusinessHours();
  return isCrmHolidayClosed(hours, now);
}
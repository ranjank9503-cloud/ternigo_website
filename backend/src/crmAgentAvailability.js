/** @param {import('./crmAutoAssignConfig.js').CrmAutoAssignConfig} config */
export function isAfterHoursOrWeekend(config, now = new Date(), holidayClosed = false) {
  if (holidayClosed) return true;
  const av = config.availability ?? {};
  if (!av.enabled) return false;

  const tz = String(av.timezone ?? "Asia/Kolkata").trim() || "Asia/Kolkata";
  const parts = localPartsInTimeZone(now, tz);
  if (!parts) return false;

  const weekendDays = Array.isArray(av.weekendDays) ? av.weekendDays.map(Number) : [0, 6];
  if (weekendDays.includes(parts.weekday)) {
    return true;
  }

  const start = parseHm(av.shiftStart ?? "09:00");
  const end = parseHm(av.shiftEnd ?? "21:00");
  if (!start || !end) return false;

  const minutes = parts.hour * 60 + parts.minute;
  const startM = start.h * 60 + start.m;
  const endM = end.h * 60 + end.m;

  if (startM <= endM) {
    return minutes < startM || minutes >= endM;
  }
  // overnight shift (e.g. 22:00–06:00)
  return minutes >= endM && minutes < startM;
}

/**
 * @param {object} agent
 * @param {import('./crmAutoAssignConfig.js').CrmAutoAssignConfig} config
 * @param {Date} [now]
 */
export function isAgentAvailableForAutoAssign(agent, config, now = new Date()) {
  if (!agent || agent.isTeamLead) return false;

  const from = agent.oooFrom ? new Date(agent.oooFrom) : null;
  const to = agent.oooTo ? new Date(agent.oooTo) : null;
  if (from && to && now >= from && now <= to) {
    return false;
  }

  const tz =
    String(agent.timezone ?? "").trim() ||
    String(config.availability?.timezone ?? "Asia/Kolkata").trim() ||
    "Asia/Kolkata";

  const agentShiftStart = String(agent.shiftStart ?? "").trim();
  const agentShiftEnd = String(agent.shiftEnd ?? "").trim();
  if (agentShiftStart && agentShiftEnd) {
    const parts = localPartsInTimeZone(now, tz);
    const start = parseHm(agentShiftStart);
    const end = parseHm(agentShiftEnd);
    if (parts && start && end) {
      const minutes = parts.hour * 60 + parts.minute;
      const startM = start.h * 60 + start.m;
      const endM = end.h * 60 + end.m;
      if (startM <= endM) {
        if (minutes < startM || minutes >= endM) return false;
      } else if (minutes >= endM && minutes < startM) {
        return false;
      }
    }
  }

  return true;
}

function parseHm(raw) {
  const m = String(raw ?? "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min) || h > 23 || min > 59) return null;
  return { h, m: min };
}

function localPartsInTimeZone(date, timeZone) {
  try {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    });
    const parts = fmt.formatToParts(date);
    const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    let hour = 0;
    let minute = 0;
    let weekday = 0;
    for (const p of parts) {
      if (p.type === "hour") hour = Number(p.value);
      if (p.type === "minute") minute = Number(p.value);
      if (p.type === "weekday") weekday = weekdayMap[p.value] ?? 0;
    }
    return { hour, minute, weekday };
  } catch {
    return null;
  }
}

/** @param {import('./crmAutoAssignConfig.js').CrmAutoAssignConfig} config */
export function resolveAfterHoursFallback(config) {
  const action = String(config.availability?.outsideShiftAction ?? "team_lead").trim();
  if (action === "unassigned") return "";
  if (action === "none") return null;
  return "team_lead";
}

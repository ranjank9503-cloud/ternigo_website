/** Parse stored label to HH:mm for <input type="time">, or "" if not a clock time. */
export function timeLabelToInputValue(label: string): string {
  const t = label.trim();
  if (!t) return "";

  const twentyFour = /^(\d{1,2}):(\d{2})$/;
  const m24 = t.match(twentyFour);
  if (m24) {
    const h = Number(m24[1]);
    const min = Number(m24[2]);
    if (h >= 0 && h <= 23 && min >= 0 && min <= 59) {
      return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
    }
  }

  const twelve = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i;
  const m12 = t.match(twelve);
  if (m12) {
    let h = Number(m12[1]) % 12;
    if (m12[3].toLowerCase() === "pm") h += 12;
    return `${String(h).padStart(2, "0")}:${m12[2]}`;
  }

  return "";
}

/** Format HH:mm (24h) as traveller-friendly label, e.g. 9:30 AM */
export function inputValueToTimeLabel(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h24 = Number(hStr);
  const min = Number(mStr);
  if (!Number.isFinite(h24) || !Number.isFinite(min)) return hhmm;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(min).padStart(2, "0")} ${period}`;
}

export function isClockTimeLabel(label: string): boolean {
  return Boolean(timeLabelToInputValue(label));
}

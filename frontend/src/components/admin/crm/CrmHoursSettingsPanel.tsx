"use client";

import {
  fetchCrmBusinessHours,
  saveCrmBusinessHours,
  type CrmBusinessHoursConfig,
  type CrmHolidayEntry,
} from "@/lib/adminCrmApi";
import { useEffect, useState } from "react";

export default function CrmHoursSettingsPanel() {
  const [hours, setHours] = useState<CrmBusinessHoursConfig | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [holidayImport, setHolidayImport] = useState("");
  const [importNote, setImportNote] = useState("");

  useEffect(() => {
    fetchCrmBusinessHours()
      .then(setHours)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!hours) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setHours(await saveCrmBusinessHours(hours));
      setMessage("Hours saved · auto-assign availability synced (AU8).");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!hours) {
    return <p className="crm-muted text-sm">{error || "Loading…"}</p>;
  }

  const weekdays = hours.officeHours[0];

  return (
    <form onSubmit={onSave} className="flex flex-col gap-5">
      <section className="crm-card space-y-4 p-6">
        <h2 className="font-display m-0 text-lg font-bold">Office hours</h2>
        <label className="block text-sm font-semibold">
          Timezone
          <input
            className="crm-input mt-2 w-full max-w-xs"
            value={hours.timezone}
            onChange={(e) => setHours({ ...hours, timezone: e.target.value })}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Weekdays start
            <input
              className="crm-input mt-2 w-full"
              value={weekdays?.start ?? "09:00"}
              onChange={(e) =>
                setHours({
                  ...hours,
                  officeHours: hours.officeHours.map((b, i) =>
                    i === 0 ? { ...b, start: e.target.value } : b,
                  ),
                })
              }
            />
          </label>
          <label className="block text-sm font-semibold">
            Weekdays end
            <input
              className="crm-input mt-2 w-full"
              value={weekdays?.end ?? "21:00"}
              onChange={(e) =>
                setHours({
                  ...hours,
                  officeHours: hours.officeHours.map((b, i) =>
                    i === 0 ? { ...b, end: e.target.value } : b,
                  ),
                })
              }
            />
          </label>
        </div>
        <Toggle
          label="SLA timers count office hours only"
          checked={hours.slaBusinessHoursOnly}
          onChange={(slaBusinessHoursOnly) => setHours({ ...hours, slaBusinessHoursOnly })}
        />
        <Toggle
          label="Travelling journeys run 24×7"
          checked={hours.travellingIgnoresHours}
          onChange={(travellingIgnoresHours) => setHours({ ...hours, travellingIgnoresHours })}
        />
        <Toggle
          label="Due dates skip closed holidays"
          checked={hours.skipClosedDaysForDueDates}
          onChange={(skipClosedDaysForDueDates) => setHours({ ...hours, skipClosedDaysForDueDates })}
        />
      </section>

      <section className="crm-card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display m-0 text-lg font-bold">Holidays</h2>
          <button
            type="button"
            className="text-sm font-semibold text-[var(--crm-accent)]"
            onClick={() =>
              setHours({
                ...hours,
                holidays: [
                  ...hours.holidays,
                  { date: new Date().toISOString().slice(0, 10), name: "Holiday", mode: "closed" },
                ],
              })
            }
          >
            + Add
          </button>
        </div>
        <div className="rounded-xl border border-dashed border-[var(--crm-line-strong)] p-4">
          <p className="crm-muted m-0 text-xs">
            Import CSV lines: <code>YYYY-MM-DD,Name,closed|skeleton</code>
          </p>
          <textarea
            className="crm-input mt-2 min-h-[72px] w-full font-mono text-xs"
            placeholder={"2026-01-26,Republic Day,closed\n2026-08-15,Independence Day,closed"}
            value={holidayImport}
            onChange={(e) => setHolidayImport(e.target.value)}
          />
          <button
            type="button"
            className="crm-btn-secondary mt-2 text-xs"
            onClick={() => {
              const parsed: CrmHolidayEntry[] = [];
              for (const line of holidayImport.split("\n")) {
                const trimmed = line.trim();
                if (!trimmed || trimmed.startsWith("#")) continue;
                const [date, name, modeRaw] = trimmed.split(",").map((s) => s.trim());
                if (!date || !name) continue;
                const mode = modeRaw === "skeleton" ? "skeleton" : "closed";
                parsed.push({ date, name, mode });
              }
              if (!parsed.length) {
                setImportNote("No valid rows — use date,name,mode.");
                return;
              }
              const existing = new Set(hours.holidays.map((h) => h.date.slice(0, 10)));
              const merged = [...hours.holidays];
              let added = 0;
              for (const row of parsed) {
                if (existing.has(row.date.slice(0, 10))) continue;
                merged.push(row);
                existing.add(row.date.slice(0, 10));
                added += 1;
              }
              setHours({ ...hours, holidays: merged });
              setImportNote(`Merged ${added} new holiday(s).`);
              setHolidayImport("");
            }}
          >
            Merge import
          </button>
          {importNote ? <p className="crm-muted m-0 mt-2 text-xs">{importNote}</p> : null}
        </div>
        <ul className="m-0 list-none divide-y divide-[var(--crm-line)] p-0">
          {hours.holidays.map((h, i) => (
            <HolidayRow
              key={`${h.date}-${i}`}
              entry={h}
              onChange={(patch) =>
                setHours({
                  ...hours,
                  holidays: hours.holidays.map((row, idx) => (idx === i ? { ...row, ...patch } : row)),
                })
              }
              onRemove={() =>
                setHours({ ...hours, holidays: hours.holidays.filter((_, idx) => idx !== i) })
              }
            />
          ))}
        </ul>
      </section>

      <section className="crm-card space-y-3 p-6">
        <h2 className="font-display m-0 text-lg font-bold">Traveller quiet hours</h2>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <input
            className="crm-input w-24"
            value={hours.quietHours.start}
            onChange={(e) =>
              setHours({ ...hours, quietHours: { ...hours.quietHours, start: e.target.value } })
            }
          />
          <span className="crm-muted">to</span>
          <input
            className="crm-input w-24"
            value={hours.quietHours.end}
            onChange={(e) =>
              setHours({ ...hours, quietHours: { ...hours.quietHours, end: e.target.value } })
            }
          />
          <span className="crm-muted">traveller local time</span>
        </div>
      </section>

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {message ? <p className="text-sm text-[var(--crm-accent)]">{message}</p> : null}
      <button type="submit" className="crm-btn-primary w-fit text-sm" disabled={busy}>
        Save changes
      </button>
    </form>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm">
      <input type="checkbox" className="mt-1" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function HolidayRow({
  entry,
  onChange,
  onRemove,
}: {
  entry: CrmHolidayEntry;
  onChange: (p: Partial<CrmHolidayEntry>) => void;
  onRemove: () => void;
}) {
  return (
    <li className="grid gap-2 py-3 sm:grid-cols-[140px_1fr_120px_auto] sm:items-center">
      <input
        type="date"
        className="crm-input text-sm"
        value={entry.date.slice(0, 10)}
        onChange={(e) => onChange({ date: e.target.value })}
      />
      <input
        className="crm-input text-sm"
        value={entry.name}
        onChange={(e) => onChange({ name: e.target.value })}
      />
      <select
        className="crm-input text-sm"
        value={entry.mode ?? "closed"}
        onChange={(e) => onChange({ mode: e.target.value as CrmHolidayEntry["mode"] })}
      >
        <option value="closed">Closed</option>
        <option value="skeleton">Skeleton team</option>
      </select>
      <button type="button" className="crm-muted text-sm font-semibold" onClick={onRemove}>
        Remove
      </button>
    </li>
  );
}
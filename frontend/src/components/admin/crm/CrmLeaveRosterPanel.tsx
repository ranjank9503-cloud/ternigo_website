"use client";

import { fetchCrmLeaveRoster, type CrmLeaveRosterEntry } from "@/lib/adminCrmApi";
import { useEffect, useMemo, useState } from "react";

function addDays(iso: string, n: number) {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function dayColumns(start: string, count: number) {
  return Array.from({ length: count }, (_, i) => addDays(start, i));
}

function spansDay(entry: CrmLeaveRosterEntry, day: string) {
  if (!entry.oooFrom || !entry.oooTo) return false;
  return day >= entry.oooFrom.slice(0, 10) && day <= entry.oooTo.slice(0, 10);
}

export default function CrmLeaveRosterPanel() {
  const [entries, setEntries] = useState<CrmLeaveRosterEntry[]>([]);
  const [error, setError] = useState("");
  const [horizonDays, setHorizonDays] = useState(14);

  useEffect(() => {
    fetchCrmLeaveRoster(horizonDays)
      .then((data) => setEntries(data.entries))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load roster."));
  }, [horizonDays]);

  const start = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const days = useMemo(() => dayColumns(start, horizonDays), [start, horizonDays]);

  return (
    <section className="crm-card overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--crm-line)] px-6 py-4">
        <h2 className="font-display m-0 text-lg font-bold">AU6 · Leave roster</h2>
        <select
          className="crm-input text-sm"
          value={horizonDays}
          onChange={(e) => setHorizonDays(Number(e.target.value))}
        >
          <option value={14}>Next 14 days</option>
          <option value={21}>Next 21 days</option>
          <option value={30}>Next 30 days</option>
        </select>
      </div>
      {error ? <p className="px-6 py-3 text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {entries.length === 0 ? (
        <p className="crm-muted px-6 py-6 text-sm">
          No upcoming OOO windows — experts set dates on My availability (AU7).
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="crm-muted border-b border-[var(--crm-line)] text-xs">
                <th className="sticky left-0 z-10 bg-white px-4 py-2 font-semibold">Agent</th>
                {days.map((d) => (
                  <th key={d} className="px-1 py-2 text-center font-semibold">
                    {new Date(`${d}T12:00:00`).toLocaleDateString("en-IN", {
                      weekday: "short",
                      day: "numeric",
                    })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.agentId} className="border-b border-[var(--crm-line)] last:border-0">
                  <td className="sticky left-0 z-10 bg-white px-4 py-2 font-semibold">
                    {entry.displayName}
                    {entry.backupAgentId ? (
                      <div className="crm-muted text-xs font-normal">Backup: {entry.backupAgentId}</div>
                    ) : null}
                  </td>
                  {days.map((d) => (
                    <td key={d} className="px-1 py-2 text-center">
                      {spansDay(entry, d) ? (
                        <span
                          className="inline-block h-6 w-full max-w-[28px] rounded-md bg-[#fff4e0]"
                          title={`${entry.oooFrom} → ${entry.oooTo}`}
                          aria-label="Out of office"
                        />
                      ) : (
                        <span className="inline-block h-6 w-full max-w-[28px]" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
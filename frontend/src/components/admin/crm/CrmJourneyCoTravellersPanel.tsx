"use client";

import {
  fetchCoTravellers,
  saveCoTravellers,
  type CoTravellerRecord,
} from "@/lib/adminCrmApi";
import { useCallback, useEffect, useState } from "react";

function emptyRow(): CoTravellerRecord {
  return { displayName: "", relationship: "", phone: "", passportName: "", dateOfBirth: "" };
}

export default function CrmJourneyCoTravellersPanel({ journeyId }: { journeyId: string }) {
  const [rows, setRows] = useState<CoTravellerRecord[]>([emptyRow()]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetchCoTravellers(journeyId)
      .then((list) => setRows(list.length ? list : [emptyRow()]))
      .catch(() => setRows([emptyRow()]));
  }, [journeyId]);

  useEffect(() => {
    load();
  }, [load]);

  function updateRow(i: number, patch: Partial<CoTravellerRecord>) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }

  function addRow() {
    setRows((prev) => [...prev, emptyRow()]);
  }

  function removeRow(i: number) {
    setRows((prev) => (prev.length <= 1 ? [emptyRow()] : prev.filter((_, idx) => idx !== i)));
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const payload = rows.filter((r) => r.displayName.trim());
      await saveCoTravellers(journeyId, payload);
      setMessage("Co-travellers saved.");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="crm-card space-y-4 p-5">
      <div>
        <h2 className="font-display m-0 text-lg font-bold">Co-travellers</h2>
        <p className="crm-muted m-0 mt-1 text-sm">
          Names and passport details for document checklist · FM7 companion data.
        </p>
      </div>
      <form onSubmit={onSave} className="space-y-4">
        {rows.map((row, i) => (
          <div
            key={`co-${i}`}
            className="grid gap-3 rounded-xl border border-[var(--crm-line)] p-4 sm:grid-cols-2"
          >
            <label className="block text-sm font-semibold sm:col-span-2">
              Display name
              <input
                className="crm-input mt-1 w-full"
                value={row.displayName}
                onChange={(e) => updateRow(i, { displayName: e.target.value })}
                placeholder="e.g. Ishita Mehta"
              />
            </label>
            <label className="block text-sm font-semibold">
              Relationship
              <input
                className="crm-input mt-1 w-full"
                value={row.relationship ?? ""}
                onChange={(e) => updateRow(i, { relationship: e.target.value })}
                placeholder="Spouse, child…"
              />
            </label>
            <label className="block text-sm font-semibold">
              Phone
              <input
                className="crm-input mt-1 w-full"
                value={row.phone ?? ""}
                onChange={(e) => updateRow(i, { phone: e.target.value })}
              />
            </label>
            <label className="block text-sm font-semibold">
              Passport name
              <input
                className="crm-input mt-1 w-full"
                value={row.passportName ?? ""}
                onChange={(e) => updateRow(i, { passportName: e.target.value })}
              />
            </label>
            <label className="block text-sm font-semibold">
              Date of birth
              <input
                type="date"
                className="crm-input mt-1 w-full"
                value={row.dateOfBirth ?? ""}
                onChange={(e) => updateRow(i, { dateOfBirth: e.target.value })}
              />
            </label>
            <div className="flex items-end sm:col-span-2">
              <button
                type="button"
                className="crm-muted text-sm font-semibold"
                onClick={() => removeRow(i)}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        <button type="button" className="text-sm font-semibold text-[var(--crm-accent)]" onClick={addRow}>
          + Add co-traveller
        </button>
        {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
        {message ? <p className="text-sm text-[var(--crm-accent)]">{message}</p> : null}
        <button type="submit" className="crm-btn-primary text-sm" disabled={busy}>
          Save co-travellers
        </button>
      </form>
    </section>
  );
}
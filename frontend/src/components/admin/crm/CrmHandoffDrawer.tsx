"use client";

import {
  fetchHandoffSuggest,
  initiateHandoff,
  type CrmHandoffSuggest,
  type CrmTravellerRecord,
} from "@/lib/adminCrmApi";
import { useEffect, useState } from "react";

export default function CrmHandoffDrawer({
  traveller,
  open,
  onClose,
  onSaved,
}: {
  traveller: CrmTravellerRecord | null;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [data, setData] = useState<CrmHandoffSuggest | null>(null);
  const [toOwnerId, setToOwnerId] = useState("");
  const [note, setNote] = useState("");
  const [manualReason, setManualReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !traveller) return;
    setError("");
    fetchHandoffSuggest(traveller.id)
      .then((s) => {
        setData(s);
        setToOwnerId(s.suggested?.id ?? s.candidates[0]?.id ?? "");
        setNote("");
        setManualReason("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load handoff."));
  }, [open, traveller]);

  if (!open || !traveller) return null;

  const q = data?.qualification ?? traveller.qualification;
  const needsManual = q && !q.readyToHandoff;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await initiateHandoff(traveller!.id, {
        toOwnerId: toOwnerId || undefined,
        handoffNote: note,
        manualQualifyReason: needsManual ? manualReason : undefined,
        version: traveller!.version,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Handoff failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
      <button type="button" className="flex-1 cursor-default" aria-label="Close" onClick={onClose} />
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl">
        <header className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-semibold">Hand over to Travel Expert</h2>
          <p className="text-sm text-slate-600">{traveller.name}</p>
          {q ? (
            <p className="mt-1 text-xs text-slate-500">
              Qualification {q.complete}/{q.total}
              {traveller.score != null ? ` · score ${traveller.score}` : ""}
            </p>
          ) : null}
        </header>
        <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
          {error ? <p className="text-sm text-red-600">{error}</p> : null}

          {needsManual ? (
            <label className="text-sm">
              <span className="font-medium text-slate-700">Manual qualify reason</span>
              <textarea
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                rows={2}
                required
                value={manualReason}
                onChange={(e) => setManualReason(e.target.value)}
                placeholder="Score or fields incomplete — why hand over anyway?"
              />
            </label>
          ) : null}

          <label className="text-sm">
            <span className="font-medium text-slate-700">Travel Expert</span>
            <select
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              value={toOwnerId}
              onChange={(e) => setToOwnerId(e.target.value)}
            >
              {(data?.candidates ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {data?.suggested?.id === c.id ? " (suggested)" : ""}
                </option>
              ))}
            </select>
            {data?.suggestionReason ? (
              <span className="mt-1 block text-xs text-slate-500">Rule: {data.suggestionReason}</span>
            ) : null}
          </label>

          <label className="text-sm">
            <span className="font-medium text-slate-700">Handover note</span>
            <textarea
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>

          <HandoffFooter busy={busy} onClose={onClose} />
        </form>
      </div>
    </div>
  );
}

function HandoffFooter({ busy, onClose }: { busy: boolean; onClose: () => void }) {
  return (
    <div className="mt-auto flex gap-2 border-t border-slate-200 pt-4">
      <button
        type="button"
        className="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold"
        onClick={onClose}
        disabled={busy}
      >
        Cancel
      </button>
      <button
        type="submit"
        className="flex-1 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        disabled={busy}
      >
        {busy ? "Assigning…" : "Assign & notify"}
      </button>
    </div>
  );
}
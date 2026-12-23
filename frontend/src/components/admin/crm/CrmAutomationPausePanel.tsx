"use client";

import {
  createCrmAutomationPause,
  deleteCrmAutomationPause,
  fetchCrmAutomationPauses,
  type CrmAutomationPause,
} from "@/lib/adminCrmApi";
import { useEffect, useState } from "react";

export default function CrmAutomationPausePanel({
  travellerId,
  canEdit,
}: {
  travellerId: string;
  canEdit: boolean;
}) {
  const [pauses, setPauses] = useState<CrmAutomationPause[]>([]);
  const [code, setCode] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const rows = await fetchCrmAutomationPauses({
      scopeType: "traveller",
      scopeId: travellerId,
    });
    setPauses(rows);
  }

  useEffect(() => {
    load().catch(() => setPauses([]));
  }, [travellerId]);

  async function onPause(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !code.trim()) return;
    setBusy(true);
    setError("");
    try {
      await createCrmAutomationPause({
        automationCode: code.trim().toUpperCase(),
        scopeType: "traveller",
        scopeId: travellerId,
        reason: reason.trim() || "Paused from traveller profile",
      });
      setCode("");
      setReason("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not pause.");
    } finally {
      setBusy(false);
    }
  }

  async function onRemove(row: CrmAutomationPause) {
    if (!canEdit) return;
    setBusy(true);
    try {
      await deleteCrmAutomationPause({
        automationCode: row.automationCode,
        scopeType: row.scopeType,
        scopeId: row.scopeId,
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="crm-card p-5">
      <h2 className="font-display m-0 text-lg font-bold">Automation pauses (AU5)</h2>
      <p className="crm-muted mt-1 text-sm">
        Stop specific automations for this traveller only.
      </p>
      {error ? <p className="mt-2 text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {pauses.length > 0 ? (
        <ul className="mt-3 space-y-2 text-sm">
          {pauses.map((p) => (
            <li
              key={`${p.automationCode}-${p.scopeId}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-[var(--crm-line)] px-3 py-2"
            >
              <span>
                <b className="font-mono text-xs">{p.automationCode}</b>
                {p.reason ? <span className="crm-muted"> · {p.reason}</span> : null}
              </span>
              {canEdit ? (
                <button
                  type="button"
                  className="text-xs font-semibold text-[var(--crm-accent)]"
                  disabled={busy}
                  onClick={() => void onRemove(p)}
                >
                  Resume
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="crm-muted mt-2 text-sm">No pauses on this lead.</p>
      )}
      {canEdit ? (
        <form onSubmit={onPause} className="mt-4 flex flex-wrap items-end gap-2">
          <label className="text-sm">
            Code
            <input
              className="crm-input ml-1 w-24 font-mono"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="B3"
            />
          </label>
          <label className="min-w-[160px] flex-1 text-sm">
            Reason
            <input
              className="crm-input mt-1 w-full"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Optional"
            />
          </label>
          <button type="submit" className="crm-btn-secondary text-sm" disabled={busy}>
            Pause
          </button>
        </form>
      ) : null}
    </section>
  );
}
"use client";

import {
  fetchCrmSlaConfig,
  saveCrmSlaConfig,
  type CrmSlaConfig,
  type CrmSlaTarget,
} from "@/lib/adminCrmApi";
import { useEffect, useState } from "react";

function formatMinutes(m: number) {
  if (m >= 24 * 60) return `${Math.round(m / 60 / 24)} d`;
  if (m >= 60) return `${Math.round(m / 60)} h`;
  if (m <= 0) return "Due time";
  return `${m} min`;
}

export default function CrmSlaSettingsPanel() {
  const [sla, setSla] = useState<CrmSlaConfig | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchCrmSlaConfig()
      .then(setSla)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  function updateTarget(id: string, patch: Partial<CrmSlaTarget>) {
    if (!sla) return;
    setSla({
      ...sla,
      targets: sla.targets.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    });
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!sla) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setSla(await saveCrmSlaConfig(sla));
      setMessage("SLA config saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!sla) {
    return <p className="text-sm text-[var(--crm-ink-muted)]">{error || "Loading…"}</p>;
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={onSave}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display m-0 text-[28px] font-bold">SLA &amp; escalations</h1>
          <p className="crm-muted m-0 mt-1 text-sm">
            Timers count business hours. Breaches surface on My Day and escalate per ladder below.
          </p>
        </div>
        <button type="submit" className="crm-btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save SLAs"}
        </button>
      </div>
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {message ? <p className="text-sm text-[var(--crm-success)]">{message}</p> : null}

      <section className="crm-card overflow-hidden" aria-labelledby="sla-targets">
        <div className="px-5 pb-2 pt-4">
          <h2 id="sla-targets" className="font-display m-0 text-lg font-bold">
            Targets
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--crm-line)] text-left text-[13px] text-[var(--crm-ink-muted)]">
                <th className="px-4 py-2">Event</th>
                <th className="px-4 py-2">Applies to</th>
                <th className="px-4 py-2">Target</th>
                <th className="px-4 py-2">Warn at</th>
                <th className="px-4 py-2">On breach</th>
              </tr>
            </thead>
            <tbody>
              {sla.targets.map((t) => (
                <tr key={t.id} className="border-b border-[var(--crm-line)] last:border-0">
                  <td className="px-4 py-3 font-semibold">{t.event}</td>
                  <td className="crm-muted px-4 py-3">{t.appliesTo}</td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={0}
                      className="crm-input w-24"
                      value={t.targetMinutes}
                      onChange={(e) =>
                        updateTarget(t.id, { targetMinutes: Number(e.target.value) || 0 })
                      }
                    />
                    <span className="crm-muted ml-2 text-xs">{formatMinutes(t.targetMinutes)}</span>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={0}
                      className="crm-input w-24"
                      value={t.warnMinutes}
                      onChange={(e) =>
                        updateTarget(t.id, { warnMinutes: Number(e.target.value) || 0 })
                      }
                    />
                  </td>
                  <td className="crm-muted px-4 py-3 text-[13px]">{t.escalateTo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <SlaEscalationGrid sla={sla} setSla={setSla} />
    </form>
  );
}

function SlaEscalationGrid({
  sla,
  setSla,
}: {
  sla: CrmSlaConfig;
  setSla: (s: CrmSlaConfig) => void;
}) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="crm-card flex flex-col gap-3 p-5">
        <h2 className="font-display m-0 text-lg font-bold">Escalation ladder</h2>
        <p className="crm-muted m-0 text-sm">Warning → breach → breach +4 h with Team Lead pinned items.</p>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={sla.escalation.autoReassignAfterTwoBreaches}
            onChange={(e) =>
              setSla({
                ...sla,
                escalation: { ...sla.escalation, autoReassignAfterTwoBreaches: e.target.checked },
              })
            }
          />
          Auto-reassign untouched new leads after 2 breaches
        </label>
      </section>
      <section className="crm-card p-5 text-sm">
        <h2 className="font-display m-0 text-lg font-bold">Business hours</h2>
        <p className="crm-muted mt-2">{sla.escalation.businessHoursNote}</p>
        <p className="crm-muted mt-2 m-0">
          Office-hour timers use{" "}
          <a href="/admin/crm/settings/hours" className="font-semibold text-[var(--crm-accent)]">
            Hours & holidays (AU8)
          </a>
          .
        </p>
      </section>
    </div>
  );
}
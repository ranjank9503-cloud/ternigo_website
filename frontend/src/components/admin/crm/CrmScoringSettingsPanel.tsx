"use client";

import {
  fetchLeadScoreWeights,
  rescoreAllTravellers,
  saveLeadScoreWeights,
  type CrmLeadScoreWeights,
} from "@/lib/adminCrmApi";
import { useEffect, useState } from "react";

const PARAMETER_ROWS = [
  { name: "Budget band", weight: 20, required: true },
  { name: "Destination", weight: 15, required: true },
  { name: "Travel month (urgency)", weight: 15, required: true },
  { name: "Travellers (pax)", weight: 10, required: true },
  { name: "Persona / trip type", weight: 10, required: false },
  { name: "Flights booked", weight: 15, required: false },
  { name: "Source & engagement", weight: 15, required: false },
] as const;

export default function CrmScoringSettingsPanel() {
  const [weights, setWeights] = useState<CrmLeadScoreWeights | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchLeadScoreWeights()
      .then(setWeights)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!weights) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const saved = await saveLeadScoreWeights(weights);
      setWeights(saved);
      setMessage("Weights saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  async function onSaveAndRescore() {
    if (!weights) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await saveLeadScoreWeights(weights);
      const result = await rescoreAllTravellers();
      setMessage(`Saved & rescored ${result.updated} traveller(s).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!weights) {
    return <p className="text-sm text-[var(--crm-ink-muted)]">{error || "Loading…"}</p>;
  }

  const weightSum = PARAMETER_ROWS.reduce((s, r) => s + r.weight, 0);

  return (
    <div className="flex flex-col gap-5">
      <ScoringHeader busy={busy} onSave={() => void onSaveAndRescore()} />
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {message ? <p className="text-sm text-[var(--crm-success)]">{message}</p> : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className="crm-card overflow-hidden" aria-labelledby="a2-params">
          <div className="flex items-center justify-between px-5 pb-2 pt-4">
            <h2 id="a2-params" className="font-display m-0 text-lg font-bold">
              Lead parameters
            </h2>
            <span className="crm-chip bg-[#e3f4f2] text-[var(--crm-success)] h-[26px] min-h-0">
              ✓ Weights total {weightSum}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--crm-line)] text-left text-[13px] text-[var(--crm-ink-muted)]">
                  <th className="px-4 py-2">Parameter</th>
                  <th className="px-4 py-2">How it scores</th>
                  <th className="px-4 py-2">Weight</th>
                  <th className="px-4 py-2">Required</th>
                </tr>
              </thead>
              <tbody>
                {PARAMETER_ROWS.map((row) => (
                  <tr key={row.name} className="border-b border-[var(--crm-line)] last:border-0">
                    <td className="px-4 py-3 font-semibold">{row.name}</td>
                    <td className="crm-muted px-4 py-3 text-[13px]">
                      Mapped in backend `leadScore.js` · tune tiers below
                    </td>
                    <td className="px-4 py-3 font-bold">{row.weight}</td>
                    <td className="px-4 py-3">{row.required ? "✓ Required" : "Optional"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="flex flex-col gap-5">
          <section className="crm-card flex flex-col gap-3 p-5" aria-labelledby="a2-stages">
            <h2 id="a2-stages" className="font-display m-0 text-lg font-bold">
              Stage definitions
            </h2>
            <StageCard
              tone="warn"
              label="Pre-qualified Lead"
              body={`Score below ${weights.qualifyThreshold} or missing required fields → LQE queue`}
            />
            <StageCard
              tone="ok"
              label="Qualified Lead"
              body={`Score ${weights.qualifyThreshold}+ and required fields → Travel Expert assignment`}
            />
            <StageCard tone="muted" label="Customer" body="Deposit recorded on a journey — automatic" />
          </section>

          <form onSubmit={onSave} className="crm-card space-y-4 p-5">
            <h2 className="font-display m-0 text-lg font-bold">Thresholds &amp; tiers</h2>
            <label className="block text-sm">
              <span className="font-medium">Qualify threshold</span>
              <input
                type="number"
                min={0}
                max={100}
                className="crm-input mt-1 w-full"
                value={weights.qualifyThreshold}
                onChange={(e) =>
                  setWeights({ ...weights, qualifyThreshold: Number(e.target.value) || 50 })
                }
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium">Tier warm minimum</span>
              <input
                type="number"
                className="crm-input mt-1 w-full"
                value={weights.tierWarmMin}
                onChange={(e) =>
                  setWeights({ ...weights, tierWarmMin: Number(e.target.value) || 50 })
                }
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium">Tier hot minimum</span>
              <input
                type="number"
                className="crm-input mt-1 w-full"
                value={weights.tierHotMin}
                onChange={(e) =>
                  setWeights({ ...weights, tierHotMin: Number(e.target.value) || 80 })
                }
              />
            </label>
            <button type="submit" className="crm-btn-primary" disabled={busy}>
              Save weights
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function ScoringHeader({
  busy,
  onSave,
}: {
  busy: boolean;
  onSave: () => void;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display m-0 text-[28px] font-bold">Lead scoring &amp; stage rules</h1>
        <p className="crm-muted m-0 mt-1 text-sm">
          Every new lead is scored 0–100 from configured weights. Score drives stage and assignment.
        </p>
      </div>
      <button type="button" className="crm-btn-primary" disabled={busy} onClick={onSave}>
        {busy ? "Saving…" : "Save & re-score open leads"}
      </button>
    </div>
  );
}

function StageCard({
  tone,
  label,
  body,
}: {
  tone: "warn" | "ok" | "muted";
  label: string;
  body: string;
}) {
  const border =
    tone === "warn"
      ? "border-[#8a5300]"
      : tone === "ok"
        ? "border-[var(--crm-success)]"
        : "border-[var(--crm-line)]";
  const chip =
    tone === "warn"
      ? "crm-chip--today"
      : tone === "ok"
        ? "bg-[#e3f4f2] text-[var(--crm-success)]"
        : "bg-[var(--crm-mist)] text-[var(--crm-ink)]";
  return (
    <div className={`rounded-2xl border-2 p-4 ${border}`}>
      <span className={`crm-chip mb-2 h-[26px] min-h-0 ${chip}`}>{label}</span>
      <p className="m-0 text-sm">{body}</p>
    </div>
  );
}
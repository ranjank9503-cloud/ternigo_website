"use client";

import { fetchCrmPipeline, saveCrmPipeline, type CrmPipelineConfig } from "@/lib/adminCrmApi";
import { useEffect, useState } from "react";

export default function CrmPipelineSettingsPanel() {
  const [pipeline, setPipeline] = useState<CrmPipelineConfig | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchCrmPipeline()
      .then(setPipeline)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  function updateStageStatuses(index: number, raw: string) {
    if (!pipeline) return;
    const statuses = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const stages = pipeline.stages.map((st, i) => (i === index ? { ...st, statuses } : st));
    setPipeline({ stages });
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!pipeline) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setPipeline(await saveCrmPipeline(pipeline));
      setMessage("Pipeline saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display m-0 text-[28px] font-bold">Pipeline &amp; dispositions</h1>
          <p className="crm-muted m-0 mt-1 text-sm">
            PRD §4 stages and statuses. Disposition drawer enforces outcomes on traveller updates.
          </p>
        </div>
      </div>
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {message ? <p className="text-sm text-[var(--crm-success)]">{message}</p> : null}

      {!pipeline ? (
        <p className="text-sm text-[var(--crm-ink-muted)]">Loading…</p>
      ) : (
        <form onSubmit={onSave} className="crm-card max-w-3xl space-y-6 p-6">
          {pipeline.stages.map((stage, index) => (
            <fieldset key={stage.id} className="space-y-2 border-t border-[var(--crm-line)] pt-4 first:border-0 first:pt-0">
              <legend className="font-display text-base font-bold">
                {stage.label}{" "}
                <span className="crm-muted text-sm font-normal">({stage.id})</span>
              </legend>
              <label className="block text-xs text-[var(--crm-ink-muted)]">
                Statuses (comma-separated)
                <textarea
                  className="crm-input mt-1 w-full"
                  rows={2}
                  value={stage.statuses.join(", ")}
                  onChange={(e) => updateStageStatuses(index, e.target.value)}
                />
              </label>
            </fieldset>
          ))}
          <button type="submit" className="crm-btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Save pipeline"}
          </button>
        </form>
      )}
    </div>
  );
}
"use client";

import CrmAutomationStepBuilder, {
  graphFromConfig,
  mergeGraphIntoConfig,
  type AutomationGraphStep,
} from "@/components/admin/crm/CrmAutomationStepBuilder";
import CrmPage from "@/components/admin/crm/CrmPage";
import { fetchCrmAutomations, patchCrmAutomation, type CrmAutomationDefinition } from "@/lib/adminCrmApi";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function CrmAutomationBuilderPage() {
  const params = useParams();
  const code = String(params.code ?? "").toUpperCase();
  const [row, setRow] = useState<CrmAutomationDefinition | null>(null);
  const [configJson, setConfigJson] = useState("");
  const [graphSteps, setGraphSteps] = useState<AutomationGraphStep[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchCrmAutomations()
      .then((all) => {
        const match = all.find((a) => a.code === code) ?? null;
        setRow(match);
        const cfg = match?.config ?? {};
        setConfigJson(JSON.stringify(cfg, null, 2));
        setGraphSteps(graphFromConfig(cfg as Record<string, unknown>));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [code]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const config = mergeGraphIntoConfig(
        JSON.parse(configJson) as Record<string, unknown>,
        graphSteps,
      );
      const saved = await patchCrmAutomation(code, { config });
      setConfigJson(JSON.stringify(config, null, 2));
      setRow(saved);
      setMessage("Configuration saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!row) {
    return (
      <CrmPage title={`Automation ${code}`} description="AU2 builder">
        <p className="text-sm text-[var(--crm-ink-muted)]">{error || "Loading…"}</p>
      </CrmPage>
    );
  }

  return (
    <CrmPage
      title={`${row.title} (${code})`}
      description="AU2 · Visual steps + JSON config. Runtime picks this up on the next cron tick."
    >
      <p className="mb-4 text-sm">
        <Link href="/admin/crm/settings/automations" className="font-semibold text-[var(--crm-accent)]">
          ← All automations
        </Link>
      </p>
      {error ? <p className="mb-3 text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {message ? <p className="mb-3 text-sm text-[var(--crm-accent)]">{message}</p> : null}

      <form onSubmit={onSave} className="crm-card max-w-3xl space-y-4 p-6">
        <p className="m-0 text-sm text-[var(--crm-ink-muted)]">{row.description}</p>
        <CrmAutomationStepBuilder
          steps={graphSteps}
          onChange={(steps) => {
            setGraphSteps(steps);
            try {
              const base = JSON.parse(configJson) as Record<string, unknown>;
              setConfigJson(JSON.stringify(mergeGraphIntoConfig(base, steps), null, 2));
            } catch {
              /* keep JSON as-is until valid */
            }
          }}
        />
        <label className="block text-sm font-semibold">
          Config JSON
          <textarea
            className="crm-input mt-2 min-h-[280px] w-full font-mono text-xs"
            value={configJson}
            onChange={(e) => setConfigJson(e.target.value)}
            spellCheck={false}
          />
        </label>
        <p className="m-0 text-xs text-[var(--crm-ink-muted)]">
          D7 example:{" "}
          <code>
            {`{ "reminders": [{ "offsetDays": -37, "taskTitle": "Balance T-37" }] }`}
          </code>
        </p>
        <button type="submit" className="crm-btn-primary text-sm" disabled={busy}>
          Save configuration
        </button>
      </form>
    </CrmPage>
  );
}
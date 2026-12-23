"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import {
  fetchCrmAutomationRuns,
  fetchCrmAutomations,
  fetchCrmIntegrationsStatus,
  patchCrmAutomation,
  type CrmAutomationDefinition,
  type CrmAutomationRun,
  type CrmIntegrationsStatus,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

function statusBadge(status: string | null) {
  if (!status) return <span className="text-[var(--crm-ink-muted)]">—</span>;
  const cls =
    status === "succeeded"
      ? "text-[var(--crm-accent)]"
      : status === "failed"
        ? "text-[var(--crm-danger)]"
        : "text-[var(--crm-ink-muted)]";
  return <span className={`text-xs font-semibold uppercase ${cls}`}>{status}</span>;
}

export default function CrmAutomationsSettingsPage() {
  const [automations, setAutomations] = useState<CrmAutomationDefinition[]>([]);
  const [runs, setRuns] = useState<CrmAutomationRun[]>([]);
  const [runFilter, setRunFilter] = useState("");
  const [error, setError] = useState("");
  const [busyCode, setBusyCode] = useState("");
  const [integrations, setIntegrations] = useState<CrmIntegrationsStatus | null>(null);

  const load = useCallback(async () => {
    const [auto, runPayload, integ] = await Promise.all([
      fetchCrmAutomations(),
      fetchCrmAutomationRuns({ limit: 40, code: runFilter || undefined }),
      fetchCrmIntegrationsStatus(),
    ]);
    setAutomations(auto);
    setRuns(runPayload.runs);
    setIntegrations(integ);
  }, [runFilter]);

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [load]);

  async function toggleField(
    row: CrmAutomationDefinition,
    field: "enabled" | "testMode",
  ) {
    if (row.implementationStatus !== "live" && field === "enabled") return;
    setBusyCode(row.code);
    setError("");
    try {
      const updated = await patchCrmAutomation(row.code, {
        [field]: !row[field],
      });
      setAutomations((prev) => prev.map((a) => (a.code === row.code ? updated : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyCode("");
    }
  }

  return (
    <CrmPage
      title="Automations (AU1)"
      description={`All 77 PRD automations (AU1). ${automations.length} loaded · live P1 rules run on CRM automation cron.`}
    >
      <p className="mb-4 flex flex-wrap gap-4 text-sm">
        <Link href="/admin/crm/settings/scoring" className="font-semibold text-[var(--crm-accent)]">
          Lead scoring
        </Link>
        <Link href="/admin/crm/settings/pipeline" className="font-semibold text-[var(--crm-accent)]">
          Pipeline
        </Link>
        <Link href="/admin/crm/settings/templates" className="font-semibold text-[var(--crm-accent)]">
          Message templates
        </Link>
        <Link href="/admin/crm/settings/automations/runs" className="font-semibold text-[var(--crm-accent)]">
          Run log (AU3)
        </Link>
        <Link href="/admin/crm/settings/automations/p2" className="font-semibold text-[var(--crm-accent)]">
          P2 · G/H/I hub
        </Link>
        <Link href="/admin/users" className="font-semibold text-[var(--crm-accent)]">
          Admin users
        </Link>
      </p>

      {error ? <p className="mb-3 text-sm text-[var(--crm-danger)]">{error}</p> : null}

      {integrations ? (
        <div className="crm-card mb-6 grid gap-3 p-4 sm:grid-cols-3">
          <div>
            <h3 className="m-0 text-sm font-semibold">Integrations (AU10)</h3>
            <ul className="mt-2 space-y-1 text-xs text-[var(--crm-ink-muted)]">
              {Object.values(integrations.channels).map((ch) => (
                <li key={ch.id}>
                  {ch.label}:{" "}
                  <span className={ch.configured ? "text-[var(--crm-accent)]" : ""}>
                    {ch.configured ? ch.mode : "not configured"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="text-xs text-[var(--crm-ink-muted)]">
            Cron: <code>{integrations.cron.automationTickPath}</code>
            <br />
            Secret: {integrations.cron.secretConfigured ? "set" : "missing (dev OK)"}
          </div>
        </div>
      ) : null}

      <div className="crm-card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-[var(--crm-border)] text-xs uppercase text-[var(--crm-ink-muted)]">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Stage</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Last run</th>
              <th className="px-4 py-3">Controls</th>
            </tr>
          </thead>
          <tbody>
            {automations.map((row) => (
              <tr key={row.code} className="border-b border-[var(--crm-border)] last:border-0">
                <td className="px-4 py-3 font-mono text-xs">{row.code}</td>
                <td className="px-4 py-3">
                  <div className="font-medium">{row.title}</div>
                  <div className="text-xs text-[var(--crm-ink-muted)]">{row.description}</div>
                </td>
                <td className="px-4 py-3 text-[var(--crm-ink-muted)]">{row.stageGroup}</td>
                <td className="px-4 py-3">
                  {row.implementationStatus === "live" ? (
                    <span className="text-xs font-semibold text-[var(--crm-accent)]">Live</span>
                  ) : (
                    <span className="text-xs text-[var(--crm-ink-muted)]">Planned</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {row.lastRunAt ? (
                    <div>
                      <div className="text-xs text-[var(--crm-ink-muted)]">
                        {new Date(row.lastRunAt).toLocaleString()}
                      </div>
                      {statusBadge(row.lastRunStatus)}
                    </div>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={row.implementationStatus !== "live" || busyCode === row.code}
                      onClick={() => toggleField(row, "enabled")}
                      className="crm-btn-secondary text-xs disabled:opacity-40"
                    >
                      {row.enabled ? "Enabled" : "Disabled"}
                    </button>
                    <button
                      type="button"
                      disabled={busyCode === row.code}
                      onClick={() => toggleField(row, "testMode")}
                      className="crm-btn-secondary text-xs disabled:opacity-40"
                      title="Log only; skip outbound sends on event automations"
                    >
                      {row.testMode ? "Test mode" : "Live send"}
                    </button>
                    {row.builder ? (
                      <Link
                        href={`/admin/crm/settings/automations/${encodeURIComponent(row.code)}`}
                        className="crm-btn-secondary inline-block text-xs"
                      >
                        Builder
                      </Link>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mb-2 mt-10 text-lg font-semibold">Run log (AU3)</h2>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="text-sm text-[var(--crm-ink-muted)]">
          Filter code
          <input
            className="crm-input ml-2 w-32"
            value={runFilter}
            onChange={(e) => setRunFilter(e.target.value.toUpperCase())}
            placeholder="B3"
          />
        </label>
        <button type="button" className="crm-btn-secondary text-sm" onClick={() => load()}>
          Refresh
        </button>
      </div>

      <div className="crm-card overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-[var(--crm-border)] text-xs uppercase text-[var(--crm-ink-muted)]">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Trigger</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Detail</th>
            </tr>
          </thead>
          <tbody>
            {runs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-[var(--crm-ink-muted)]">
                  No runs yet — waiting for automation cron.
                </td>
              </tr>
            ) : (
              runs.map((run) => (
                <tr key={run.id} className="border-b border-[var(--crm-border)] last:border-0">
                  <td className="px-4 py-3 text-xs text-[var(--crm-ink-muted)]">
                    {new Date(run.startedAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{run.automationCode}</td>
                  <td className="px-4 py-3 text-xs">{run.triggerKind}</td>
                  <td className="px-4 py-3">{statusBadge(run.status)}</td>
                  <td className="max-w-xs truncate px-4 py-3 font-mono text-xs text-[var(--crm-ink-muted)]">
                    {run.errorMessage ||
                      (run.result ? JSON.stringify(run.result) : run.idempotencyKey || "—")}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </CrmPage>
  );
}
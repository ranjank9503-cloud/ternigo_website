"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import { fetchCrmAutomationRuns, type CrmAutomationRun } from "@/lib/adminCrmApi";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export default function CrmAutomationRunsPage() {
  const [runs, setRuns] = useState<CrmAutomationRun[]>([]);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetchCrmAutomationRuns({ limit: 80, code: code || undefined })
      .then((p) => {
        setRuns(p.runs);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [code]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <CrmPage title="Automation run log" description="AU3 · Failed runs also create staff tasks.">
      <p className="mb-4 text-sm">
        <Link href="/admin/crm/settings/automations" className="font-semibold text-[var(--crm-accent)]">
          ← Automations
        </Link>
      </p>
      <label className="mb-4 block max-w-xs text-sm font-semibold">
        Filter by code
        <input
          className="crm-input mt-1 w-full uppercase"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="e.g. G1"
        />
      </label>
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      <section className="crm-card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="crm-muted border-b border-[var(--crm-line)]">
              <th className="px-4 py-2 font-semibold">Code</th>
              <th className="px-3 py-2 font-semibold">Status</th>
              <th className="px-3 py-2 font-semibold">Started</th>
              <th className="px-3 py-2 font-semibold">Error</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <tr key={r.id} className="border-b border-[var(--crm-line)] last:border-0">
                <td className="px-4 py-2 font-mono">{r.automationCode}</td>
                <td className="px-3 py-2">{r.status}</td>
                <td className="crm-muted px-3 py-2 tabular-nums">
                  {r.startedAt ? new Date(r.startedAt).toLocaleString("en-IN") : "—"}
                </td>
                <td className="crm-muted max-w-[280px] truncate px-3 py-2">{r.errorMessage || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </CrmPage>
  );
}
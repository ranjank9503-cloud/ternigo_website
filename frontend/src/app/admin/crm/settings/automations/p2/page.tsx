"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import {
  fetchCrmAutomations,
  patchCrmAutomation,
  type CrmAutomationDefinition,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

const P2_GROUPS = new Set(["G", "H", "I"]);

export default function CrmP2AutomationsPage() {
  const [automations, setAutomations] = useState<CrmAutomationDefinition[]>([]);
  const [error, setError] = useState("");
  const [busyCode, setBusyCode] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");

  const load = useCallback(() => {
    fetchCrmAutomations()
      .then(setAutomations)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const p2 = useMemo(
    () => automations.filter((a) => P2_GROUPS.has(a.code.charAt(0).toUpperCase())),
    [automations],
  );

  const filtered = useMemo(() => {
    if (groupFilter === "all") return p2;
    return p2.filter((a) => a.code.toUpperCase().startsWith(groupFilter));
  }, [p2, groupFilter]);

  async function toggleEnabled(row: CrmAutomationDefinition) {
    setBusyCode(row.code);
    try {
      const updated = await patchCrmAutomation(row.code, { enabled: !row.enabled });
      setAutomations((prev) => prev.map((a) => (a.code === row.code ? updated : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyCode("");
    }
  }

  const stubs = filtered.filter((a) => a.implementationStatus !== "live").length;
  const live = filtered.filter((a) => a.implementationStatus === "live").length;

  return (
    <CrmPage
      title="P2 automations · G / H / I"
      description="Growth, changes, and internal ops series — stubs run on cron; enable test mode on AU1 for dry runs."
    >
      <p className="mb-4 text-sm">
        <Link href="/admin/crm/settings/automations" className="font-semibold text-[var(--crm-accent)]">
          ← Full catalogue (AU1)
        </Link>
      </p>
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

      <div className="mb-4 flex flex-wrap gap-2">
        {["all", "G", "H", "I"].map((g) => (
          <button
            key={g}
            type="button"
            className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${
              groupFilter === g
                ? "border-[var(--crm-ink)] bg-[var(--crm-ink)] text-white"
                : "border-[var(--crm-line-strong)]"
            }`}
            onClick={() => setGroupFilter(g)}
          >
            {g === "all" ? "All P2" : `${g} series`}
          </button>
        ))}
        <span className="crm-muted self-center text-sm">
          {live} live · {stubs} catalogue/stub
        </span>
      </div>

      <div className="crm-card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="crm-muted border-b border-[var(--crm-line)] text-xs uppercase">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Runtime</th>
              <th className="px-4 py-3">Controls</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr key={row.code} className="border-b border-[var(--crm-line)] last:border-0">
                <td className="px-4 py-3 font-mono text-xs">{row.code}</td>
                <td className="px-4 py-3">
                  <div className="font-medium">{row.title}</div>
                  <div className="crm-muted text-xs">{row.description}</div>
                </td>
                <td className="px-4 py-3">
                  {row.implementationStatus === "live" ? (
                    <span className="text-xs font-semibold text-[var(--crm-success)]">Live handler</span>
                  ) : (
                    <span className="text-xs text-[var(--crm-warning)]">Cron stub (metadata)</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <RowControls row={row} busy={busyCode === row.code} onToggle={() => toggleEnabled(row)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CrmPage>
  );
}

function RowControls({
  row,
  busy,
  onToggle,
}: {
  row: CrmAutomationDefinition;
  busy: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className="crm-btn-secondary text-xs"
        disabled={busy}
        onClick={onToggle}
      >
        {row.enabled ? "Enabled" : "Disabled"}
      </button>
      {row.builder ? (
        <Link
          href={`/admin/crm/settings/automations/${encodeURIComponent(row.code)}`}
          className="crm-btn-secondary inline-block text-xs"
        >
          AU2 builder
        </Link>
      ) : null}
    </div>
  );
}
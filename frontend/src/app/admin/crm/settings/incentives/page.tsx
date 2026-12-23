"use client";

import CrmIncentiveAcceptancePanel from "@/components/admin/crm/CrmIncentiveAcceptancePanel";
import CrmPage from "@/components/admin/crm/CrmPage";
import {
  downloadIncentivePayrollCsv,
  fetchIncentiveAdminSummary,
  type CrmIncentivePlan,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export default function CrmIncentivesAdminPage() {
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof fetchIncentiveAdminSummary>> | null>(
    null,
  );
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetchIncentiveAdminSummary()
      .then(setSummary)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <CrmPage
      title="Incentive plans"
      description="G6 · Plans, four-eyes go-live, payroll CSV export."
      actions={
        <button
          type="button"
          className="crm-btn-quiet text-sm"
          onClick={() => downloadIncentivePayrollCsv().catch((e) => setError(String(e)))}
        >
          Export payroll CSV
        </button>
      }
    >
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

      <div className="mb-6">
        <CrmIncentiveAcceptancePanel />
      </div>

      {summary ? (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Tile label="December forecast" value={`₹${summary.forecastInr.toLocaleString("en-IN")}`} />
          <Tile label="Earned so far" value={`₹${summary.earnedInr.toLocaleString("en-IN")}`} />
          <Tile
            label="Waiting for travel"
            value={`₹${summary.waitingTravelInr.toLocaleString("en-IN")}`}
          />
          <Tile label="Live plans" value={String(summary.planCount)} />
        </div>
      ) : null}

      <section className="crm-card overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-6 py-4">
          <h2 className="font-display m-0 text-lg font-bold">Plans</h2>
        </div>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="crm-muted border-y border-[var(--crm-line)]">
              <th className="px-6 py-2 font-semibold">Name</th>
              <th className="px-3 py-2 font-semibold">Status</th>
              <th className="px-3 py-2 font-semibold">Type</th>
              <th className="px-3 py-2 font-semibold" />
            </tr>
          </thead>
          <tbody>
            {(summary?.plans ?? []).map((p) => (
              <PlanRow key={p.id} plan={p} />
            ))}
          </tbody>
        </table>
      </section>
    </CrmPage>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="crm-card p-4">
      <span className="crm-muted text-sm font-semibold">{label}</span>
      <p className="font-display m-0 mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

function PlanRow({ plan }: { plan: CrmIncentivePlan }) {
  return (
    <tr className="border-b border-[var(--crm-line)] last:border-0">
      <td className="px-6 py-3 font-semibold">{plan.name}</td>
      <td className="px-3 py-3">{plan.status}</td>
      <td className="px-3 py-3">{plan.planType}</td>
      <td className="px-3 py-3 text-right">
        <Link
          href={`/admin/crm/settings/incentives/${plan.id}`}
          className="font-semibold text-[var(--crm-accent)]"
        >
          Edit logic
        </Link>
      </td>
    </tr>
  );
}
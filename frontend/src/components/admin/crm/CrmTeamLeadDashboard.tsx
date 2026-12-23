"use client";

import { CrmStatCardsSkeleton } from "@/components/admin/crm/fm0/CrmLoading";
import CrmFunnelBars from "@/components/admin/crm/CrmFunnelBars";
import CrmRoleDashboard from "@/components/admin/crm/CrmRoleDashboard";
import { fetchCrmReportsDashboard, type CrmReportsDashboard } from "@/lib/adminCrmApi";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export default function CrmTeamLeadDashboard() {
  const [reports, setReports] = useState<CrmReportsDashboard | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetchCrmReportsDashboard({ scope: "team", variant: "team_lead" })
      .then((d) => {
        setReports(d);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const queue = reports?.teamLeadOps;
  const tlKpis = queue?.kpis;

  return (
    <div className="flex flex-col gap-5">
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

      {!reports && !error ? <CrmStatCardsSkeleton count={4} /> : null}

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display text-2xl font-bold">Team dashboard</span>
          <span className="crm-chip bg-[var(--crm-surface-soft)]">R2 · Team Lead view</span>
        </div>
        <p className="crm-muted m-0 mt-1 text-sm">
          Your squad · Decisions, margin approvals, and verify queues first
        </p>
      </div>

      {tlKpis ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <TlKpi
            label="Overdue follow-ups"
            value={tlKpis.overdueFollowUps ?? 0}
            tone={(tlKpis.overdueFollowUps ?? 0) > 0 ? "danger" : "default"}
          />
          <TlKpi
            label="Quotes late (24h SLA)"
            value={tlKpis.quoteLate24h ?? 0}
            tone={(tlKpis.quoteLate24h ?? 0) > 0 ? "warning" : "default"}
          />
          <TlKpi label="Bank verify queue" value={tlKpis.bankVerifyPending ?? 0} />
          <TlKpi
            label="Recovery (NPS ≤6)"
            value={tlKpis.recoveryQueue ?? 0}
            tone={(tlKpis.recoveryQueue ?? 0) > 0 ? "warning" : "default"}
          />
          <TlKpi
            label="Rewards to fulfil"
            value={tlKpis.rewardsPending ?? 0}
            tone={(tlKpis.rewardsPending ?? 0) > 0 ? "warning" : "default"}
          />
        </div>
      ) : null}

      {queue && queue.items.length > 0 ? (
        <section className="crm-card overflow-hidden">
          <h2 className="font-display m-0 border-b border-[var(--crm-line)] px-6 py-4 text-lg font-bold">
            Needs your decision
          </h2>
          <ul className="m-0 flex flex-col gap-0 p-0">
            {queue.items.map((item, i) => (
              <li
                key={`${item.kind}-${i}`}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--crm-line)] px-6 py-3 last:border-0"
              >
                <div>
                  <span
                    className={`crm-chip mr-2 ${
                      item.kind === "unassigned" || item.kind === "recovery"
                        ? "bg-[var(--crm-danger-soft)] text-[var(--crm-danger)]"
                        : item.kind === "verify" || item.kind === "reward"
                          ? "bg-[var(--crm-warning-soft)] text-[var(--crm-warning)]"
                          : "bg-[var(--crm-surface-soft)] text-[var(--crm-ink)]"
                    }`}
                  >
                    {item.kind === "approval"
                      ? "Approval"
                      : item.kind === "verify"
                        ? "Verify"
                        : item.kind === "recovery"
                          ? "Recovery"
                          : item.kind === "reward"
                            ? "Reward"
                            : "Unassigned"}
                  </span>
                  <b className="text-sm">{item.title}</b>
                  {item.detail ? (
                    <p className="crm-muted m-0 mt-0.5 text-sm">{item.detail}</p>
                  ) : null}
                </div>
                <Link href={item.href} className="text-sm font-semibold text-[var(--crm-accent)]">
                  Open
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {reports?.funnel?.stages?.length ? (
        <CrmFunnelBars
          title="Qualified pipeline (new travellers 30d)"
          items={reports.funnel.stages.slice(0, 8).map((s) => ({
            label: `${s.stage} · ${s.status}`,
            count: s.count,
          }))}
        />
      ) : null}

      <CrmRoleDashboard />
    </div>
  );
}

function TlKpi({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: number;
  tone?: "default" | "warning" | "danger";
}) {
  const border =
    tone === "danger"
      ? "border-[var(--crm-danger)]"
      : tone === "warning"
        ? "border-[var(--crm-warning)]"
        : "border-[var(--crm-line)]";
  return (
    <div className={`crm-card flex flex-col gap-1 p-4 ${border}`}>
      <span className="crm-muted text-sm font-semibold">{label}</span>
      <b className="font-display text-3xl leading-8">{value}</b>
    </div>
  );
}
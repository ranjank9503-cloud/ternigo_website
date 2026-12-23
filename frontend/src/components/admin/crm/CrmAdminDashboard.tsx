"use client";

import CrmCapacityBars from "@/components/admin/crm/CrmCapacityBars";
import CrmFunnelBars from "@/components/admin/crm/CrmFunnelBars";
import { CrmStatCardsSkeleton } from "@/components/admin/crm/fm0/CrmLoading";
import { fetchCrmReportsDashboard, type CrmReportsDashboard } from "@/lib/adminCrmApi";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export default function CrmAdminDashboard() {
  const [reports, setReports] = useState<CrmReportsDashboard | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetchCrmReportsDashboard({ scope: "team", variant: "admin" })
      .then((d) => {
        setReports(d);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const ops = reports?.adminOps;
  const todayLabel = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div className="flex flex-col gap-6">
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-2xl font-bold">Admin dashboard</span>
            <span className="crm-chip bg-[var(--crm-ink)] text-white">R1 · Admin view</span>
          </div>
          <p className="crm-muted m-0 mt-1 text-sm">
            Whole company · {todayLabel} · Are leads reaching the right people on time?
          </p>
        </div>
        <Link
          href="/admin/crm/settings/assignment"
          className="text-sm font-semibold text-[var(--crm-accent)]"
        >
          Edit assignment rules
        </Link>
      </div>

      {!reports && !error ? <CrmStatCardsSkeleton count={5} /> : null}

      {ops ? (
        <>
          {ops.managerKpis ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <AdminKpi
                label="Qualified rate"
                value={
                  ops.managerKpis.qualifiedRatePct != null
                    ? `${ops.managerKpis.qualifiedRatePct}%`
                    : "—"
                }
                hint="Pre-qualified → Qualified (30d)"
              />
              <AdminKpi
                label="Win rate"
                value={ops.managerKpis.winRatePct != null ? `${ops.managerKpis.winRatePct}%` : "—"}
                hint="Qualified → Customer (90d)"
              />
              <AdminKpi
                label="First response"
                value={
                  ops.managerKpis.avgFirstResponseMin != null
                    ? `${ops.managerKpis.avgFirstResponseMin} min`
                    : "—"
                }
                hint="Within 30 min SLA target"
              />
              <AdminKpi
                label="Follow-ups on time"
                value={
                  ops.managerKpis.followUpsOnTimePct != null
                    ? `${ops.managerKpis.followUpsOnTimePct}%`
                    : "—"
                }
                hint="Scheduled next steps not overdue"
              />
              <AdminKpi
                label="Revenue booked"
                value={ops.managerKpis.revenueBookedLabel ?? "—"}
                hint={`${ops.managerKpis.revenueJourneyCount ?? 0} journeys MTD`}
              />
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <AdminKpi
              label="New leads today"
              value={ops.newLeadsToday}
              hint={`${ops.routedBelowThreshold} below ${ops.qualifyThreshold} · ${ops.routedAtOrAbove} qualified route`}
            />
            <AdminKpi
              label="Average lead score"
              value={ops.avgLeadScore ?? "—"}
              hint={`Threshold: ${ops.qualifyThreshold}`}
            />
            <AdminKpi
              label="Unassigned open"
              value={ops.unassignedOpen}
              hint="No owner on pipeline"
              tone={ops.unassignedOpen > 0 ? "danger" : "default"}
            />
            <AdminKpi
              label="SLA breaches today"
              value={ops.slaBreachesToday}
              hint="First contact · follow-up SLA"
              tone={ops.slaBreachesToday > 0 ? "warning" : "default"}
            />
            <AdminKpi
              label="Active CRM users"
              value={`${ops.activeCrmUsers} / ${ops.totalCrmUsers}`}
              hint="Roles with CRM access"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="crm-card p-6">
              <h2 className="font-display m-0 text-lg font-bold">Where today&apos;s leads went</h2>
              <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <div className="rounded-xl bg-[var(--crm-surface-soft)] p-4 text-center">
                  <b className="font-display text-2xl">{ops.newLeadsToday}</b>
                  <p className="crm-muted m-0 text-xs">New leads, auto-scored</p>
                </div>
                <span className="crm-muted text-xl">→</span>
                <div className="flex flex-col gap-2 text-sm">
                  <div className="flex justify-between gap-2 rounded-xl bg-[var(--crm-surface-soft)] px-3 py-2">
                    <span>
                      <b>Score &lt; {ops.qualifyThreshold}</b> → LQE
                    </span>
                    <b className="tabular-nums">{ops.routedBelowThreshold}</b>
                  </div>
                  <div className="flex justify-between gap-2 rounded-xl bg-[var(--crm-ink)] px-3 py-2 text-white">
                    <span>
                      <b>Score {ops.qualifyThreshold}+</b> → Travel Experts
                    </span>
                    <b className="tabular-nums">{ops.routedAtOrAbove}</b>
                  </div>
                </div>
              </div>
            </section>

            <section className="crm-card p-6">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-display m-0 text-lg font-bold">Open leads per person</h2>
                <Link
                  href="/admin/crm/settings/users"
                  className="ml-auto text-sm font-semibold text-[var(--crm-accent)]"
                >
                  Manage users
                </Link>
              </div>
              <CrmCapacityBars rows={ops.capacity} />
              {ops.atCapacityCount > 0 ? (
                <p className="crm-muted m-0 mt-2 text-xs">
                  {ops.atCapacityCount} agent(s) at capacity — skipped by round robin until load drops.
                </p>
              ) : (
                <p className="crm-muted m-0 mt-2 text-xs">
                  Capacity snapshot from assignment engine
                  {ops.capacityCapturedAt
                    ? ` · automation I6 at ${new Date(ops.capacityCapturedAt).toLocaleString("en-IN")}`
                    : ""}
                  .
                </p>
              )}
            </section>
          </div>

          {ops.assignmentRules && ops.assignmentRules.length > 0 ? (
            <section className="crm-card overflow-hidden">
              <h2 className="font-display m-0 border-b border-[var(--crm-line)] px-6 py-4 text-lg font-bold">
                Where today&apos;s leads went · assignment rules
              </h2>
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr className="crm-muted border-b border-[var(--crm-line)]">
                    <th className="px-6 py-2 font-semibold">Rule</th>
                    <th className="px-3 py-2 font-semibold">Matched today</th>
                    <th className="px-3 py-2 font-semibold">Time to assign</th>
                    <th className="px-3 py-2 font-semibold">Waiting</th>
                  </tr>
                </thead>
                <tbody>
                  {ops.assignmentRules.map((row) => (
                    <tr key={row.ruleLabel} className="border-b border-[var(--crm-line)] last:border-0">
                      <td className="px-6 py-3 font-medium">{row.ruleLabel}</td>
                      <td className="px-3 py-3 tabular-nums">{row.matched}</td>
                      <td className="crm-muted px-3 py-3">{row.avgAssignLabel}</td>
                      <td className="px-3 py-3">
                        {row.waiting > 0 ? (
                          <span className="crm-chip bg-[var(--crm-danger-soft)] text-[var(--crm-danger)]">
                            {row.waiting}
                          </span>
                        ) : (
                          <span className="crm-chip bg-[var(--crm-success-soft)] text-[var(--crm-success)]">
                            0
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : (
            <p className="crm-muted m-0 text-sm">
              Assignment audit will populate after new ingests with auto-assign (crm_assign_events).
            </p>
          )}
        </>
      ) : null}

      {reports?.funnel ? (
        <CrmFunnelBars
          title={`Disposition outcomes (${reports.funnel.days}d)`}
          items={reports.funnel.outcomes.slice(0, 8).map((o) => ({
            label: o.outcome,
            count: o.count,
          }))}
        />
      ) : null}

      {reports && reports.kpis ? (
        <div className="flex flex-wrap gap-3 text-sm">
          <Link href="/admin/crm/reports" className="font-semibold text-[var(--crm-accent)]">
            Full reports hub →
          </Link>
          <Link href="/admin/crm/my-day" className="font-semibold text-[var(--crm-accent)]">
            Team My Day →
          </Link>
          <span className="crm-muted">
            Queue: {reports.kpis.overdue} overdue · {reports.kpis.dueToday} due today
          </span>
        </div>
      ) : null}
    </div>
  );
}

function AdminKpi({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint: string;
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
      <span className="crm-muted text-xs">{hint}</span>
    </div>
  );
}
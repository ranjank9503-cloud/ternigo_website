"use client";

import CrmFunnelBars from "@/components/admin/crm/CrmFunnelBars";
import {
  fetchCrmReportsDashboard,
  fetchLeadAttributionSummary,
  type CrmReportsDashboard,
} from "@/lib/adminCrmApi";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { resolveCrmRole } from "@/lib/crm/crmRole";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export default function CrmReportsHub() {
  const { profile } = useAdminAccess();
  const role = profile ? resolveCrmRole(profile) : "travel_expert";
  const scope = role === "admin" || role === "team_lead" ? "team" : "me";
  const variant = role === "admin" ? "admin" : role === "team_lead" ? "team_lead" : "travel_expert";

  const [dash, setDash] = useState<CrmReportsDashboard | null>(null);
  const [attribution, setAttribution] = useState<Awaited<
    ReturnType<typeof fetchLeadAttributionSummary>
  > | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    Promise.all([fetchCrmReportsDashboard({ scope, variant }), fetchLeadAttributionSummary()])
      .then(([d, attr]) => {
        setDash(d);
        setAttribution(attr);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [scope, variant]);

  useEffect(() => {
    load();
  }, [load]);

  const kpis = dash?.kpis;

  return (
    <div className="flex flex-col gap-5">
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

      {dash ? (
        <p className="crm-muted m-0 text-xs">
          Phase 6 · Computed {new Date(dash.computedAt).toLocaleString("en-IN")} · stale after{" "}
          {Math.round(dash.staleAfterMs / 60000)}m
        </p>
      ) : null}

      {dash?.managerKpis ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <StatCard
            label="Qualified rate"
            value={
              dash.managerKpis.qualifiedRatePct != null
                ? `${dash.managerKpis.qualifiedRatePct}%`
                : "—"
            }
            hint="30d travellers"
          />
          <StatCard
            label="Win rate"
            value={dash.managerKpis.winRatePct != null ? `${dash.managerKpis.winRatePct}%` : "—"}
            hint="90d closed"
          />
          <StatCard
            label="First response"
            value={
              dash.managerKpis.avgFirstResponseMin != null
                ? `${dash.managerKpis.avgFirstResponseMin} min`
                : "—"
            }
            hint="Avg first contact"
          />
          <StatCard
            label="Follow-ups on time"
            value={
              dash.managerKpis.followUpsOnTimePct != null
                ? `${dash.managerKpis.followUpsOnTimePct}%`
                : "—"
            }
            hint="Open pipeline"
          />
          <StatCard
            label="Revenue booked"
            value={dash.managerKpis.revenueBookedLabel ?? "—"}
            hint={`${dash.managerKpis.revenueJourneyCount} journeys MTD`}
          />
          <StatCard
            label="SLA hit rate"
            value={kpis?.slaHitRatePct != null ? `${kpis.slaHitRatePct}%` : "—"}
            hint={`${kpis?.slaBreached ?? 0} breached`}
          />
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Open deals" value={kpis?.openDeals ?? 0} hint="Pipeline volume" />
        <StatCard label="Won" value={kpis?.won ?? 0} hint="CLOSED_WON" />
        <StatCard label="Lost" value={kpis?.lost ?? 0} hint="CLOSED_LOST" />
        <StatCard
          label="SLA hit rate"
          value={kpis?.slaHitRatePct != null ? `${kpis.slaHitRatePct}%` : "—"}
          hint={`${kpis?.slaBreached ?? 0} breached`}
        />
      </div>

      {dash?.funnel ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <CrmFunnelBars
            title={`Disposition outcomes (${dash.funnel.days}d)`}
            items={dash.funnel.outcomes.map((o) => ({ label: o.outcome, count: o.count }))}
          />
          <CrmFunnelBars
            title="New travellers by stage (30d)"
            items={(dash.funnel.stages ?? []).map((s) => ({
              label: `${s.stage} · ${s.status}`,
              count: s.count,
            }))}
          />
        </div>
      ) : null}

      {dash && dash.team.length > 0 ? (
        <section className="crm-card overflow-hidden">
          <h2 className="font-display m-0 border-b border-[var(--crm-line)] px-6 py-4 text-lg font-bold">
            Team leaderboard
          </h2>
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="crm-muted border-b border-[var(--crm-line)]">
                <th className="px-6 py-2 font-semibold">Agent</th>
                <th className="px-3 py-2 font-semibold">Open leads</th>
                <th className="px-3 py-2 font-semibold">Tasks today</th>
                <th className="px-3 py-2 font-semibold">XP · Level</th>
              </tr>
            </thead>
            <tbody>
              {dash.team.map((r) => (
                <tr key={r.username} className="border-b border-[var(--crm-line)] last:border-0">
                  <td className="px-6 py-3 font-semibold">{r.displayName}</td>
                  <td className="px-3 py-3 tabular-nums">{r.openLeads}</td>
                  <td className="px-3 py-3 tabular-nums">{r.tasksDoneToday}</td>
                  <td className="px-3 py-3 tabular-nums">
                    {r.xp} · L{r.level}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {attribution ? (
        <section className="crm-card p-5">
          <h2 className="font-display m-0 text-lg font-bold">Lead attribution</h2>
          <p className="crm-muted mt-1 text-sm">{attribution.total} attributed deals</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {Object.entries(attribution.byChannel).map(([ch, count]) => (
              <li key={ch} className="flex justify-between rounded-lg bg-[var(--crm-soft)] px-3 py-2 text-sm">
                <span>{ch}</span>
                <b>{count}</b>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Link href="/admin/crm/dashboard" className="text-sm font-semibold text-[var(--crm-accent)]">
        Open role dashboard (R1–R4) →
      </Link>
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: number | string;
  hint: string;
}) {
  return (
    <div className="crm-card flex flex-col gap-1 p-4">
      <span className="crm-muted text-sm font-semibold">{label}</span>
      <b className="font-display text-3xl leading-8">{value}</b>
      <span className="crm-muted text-sm">{hint}</span>
    </div>
  );
}

function BreakdownTable({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <section className="crm-card overflow-hidden">
      <h2 className="font-display m-0 border-b border-[var(--crm-line)] px-5 py-4 text-lg font-bold">
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="crm-muted px-5 py-6 text-sm">No data.</p>
      ) : (
        <table className="w-full text-left text-sm">
          <tbody>
            {rows.map(([label, count]) => (
              <tr key={label} className="border-b border-[var(--crm-line)] last:border-0">
                <td className="px-5 py-2.5">{label}</td>
                <td className="px-5 py-2.5 text-right font-semibold tabular-nums">{count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
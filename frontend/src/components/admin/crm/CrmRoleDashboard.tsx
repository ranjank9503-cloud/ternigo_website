"use client";

import { CrmStatCardsSkeleton } from "@/components/admin/crm/fm0/CrmLoading";
import CrmFunnelBars from "@/components/admin/crm/CrmFunnelBars";
import CrmGamificationStrip from "@/components/admin/crm/CrmGamificationStrip";
import {
  fetchAtRiskDeals,
  fetchCrmReportsDashboard,
  fetchDeals,
  fetchMyDay,
  type CrmMyDayPayload,
  type CrmReportsDashboard,
  type DealRecord,
} from "@/lib/adminCrmApi";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import { resolveCrmRole } from "@/lib/crm/crmRole";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

function KpiCard({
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
  const labelColor =
    tone === "danger"
      ? "text-[var(--crm-danger)]"
      : tone === "warning"
        ? "text-[var(--crm-warning)]"
        : "text-[var(--crm-ink-muted)]";
  return (
    <div className={`crm-card flex flex-col gap-1 p-4 ${border}`}>
      <span className={`text-sm font-semibold ${labelColor}`}>{label}</span>
      <b className="font-display text-3xl leading-8">{value}</b>
      <span className="crm-muted text-sm">{hint}</span>
    </div>
  );
}

const QUOTE_STATUSES = new Set([
  "QUOTE_IN_PROGRESS",
  "PROPOSAL_SENT",
  "REVISION_REQUESTED",
]);

export default function CrmRoleDashboard() {
  const { profile } = useAdminAccess();
  const username = profile?.username ?? "";
  const role = profile ? resolveCrmRole(profile) : "travel_expert";
  const [myDay, setMyDay] = useState<CrmMyDayPayload | null>(null);
  const [reports, setReports] = useState<CrmReportsDashboard | null>(null);
  const [deals, setDeals] = useState<DealRecord[]>([]);
  const [atRisk, setAtRisk] = useState<DealRecord[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const variant =
    role === "admin" ? "admin" : role === "team_lead" ? "team_lead" : "travel_expert";
  const myDayScope = role === "admin" || role === "team_lead" ? "team" : "me";

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetchMyDay(myDayScope),
      fetchCrmReportsDashboard({ scope: myDayScope, variant }),
      fetchDeals(),
      fetchAtRiskDeals().catch(() => []),
    ])
      .then(([day, dash, allDeals, risk]) => {
        setMyDay(day);
        setReports(dash);
        const dealScope =
          role === "admin" || role === "team_lead"
            ? allDeals
            : allDeals.filter((d) => d.assignedTo === username);
        setDeals(dealScope);
        setAtRisk(risk);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."))
      .finally(() => setLoading(false));
  }, [username, role, myDayScope, variant]);

  useEffect(() => {
    load();
  }, [load]);

  const quoteDeals = useMemo(
    () => deals.filter((d) => QUOTE_STATUSES.has(d.status)),
    [deals],
  );

  const revisions = useMemo(
    () => deals.filter((d) => d.status === "REVISION_REQUESTED"),
    [deals],
  );

  const counts = myDay?.counts;
  const kpis = reports?.kpis;

  const staleNote = reports
    ? `R1–R4 · ${new Date(reports.computedAt).toLocaleString("en-IN")}`
    : null;

  return (
    <div className="flex flex-col gap-5">
      {role === "travel_expert" ? (
        <div className="flex flex-col gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display m-0 text-2xl font-bold">My sales dashboard</h1>
              <span className="crm-chip bg-[var(--crm-surface-soft)]">R4 · Travel Expert view</span>
            </div>
            <p className="crm-muted m-0 mt-1 text-sm">Qualified leads and quotes · your bookings strip below</p>
          </div>
          <CrmGamificationStrip />
        </div>
      ) : null}
      {staleNote ? <p className="crm-muted m-0 text-xs">{staleNote}</p> : null}
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {(role === "admin" || role === "team_lead") && (
        <p className="crm-muted m-0 text-sm">
          Team scope from reports API. Per-agent deal rows still list assigned deals.
        </p>
      )}

      {loading ? (
        <CrmStatCardsSkeleton count={role === "travel_expert" ? 5 : 4} />
      ) : (
        <>
          <MetricGrid
            variant={role === "travel_expert" ? "travel_expert" : "default"}
            counts={counts}
            kpis={kpis}
            teSales={kpis?.teSales}
            quoteCount={quoteDeals.length}
            revisionCount={revisions.length}
            atRisk={atRisk.length}
            bookings={myDay?.bookingsNeedYou?.length ?? 0}
          />

          {reports && reports.team.length > 0 ? <TeamTable rows={reports.team} /> : null}

          {reports?.funnel ? <FunnelSection funnel={reports.funnel} /> : null}

          <QuotesSection deals={quoteDeals.slice(0, 6)} />
          <BookingsStrip items={myDay?.bookingsNeedYou ?? []} />
        </>
      )}

      {role === "travel_expert" ? (
        <Link
          href="/admin/crm/me/performance"
          className="crm-muted text-sm font-semibold text-[var(--crm-accent)]"
        >
          My performance →
        </Link>
      ) : null}
    </div>
  );
}

function MetricGrid({
  variant = "default",
  counts,
  kpis,
  teSales,
  quoteCount,
  revisionCount,
  atRisk,
  bookings,
}: {
  variant?: "default" | "travel_expert";
  counts?: CrmMyDayPayload["counts"];
  kpis?: CrmReportsDashboard["kpis"];
  teSales?: NonNullable<CrmReportsDashboard["kpis"]["teSales"]>;
  quoteCount: number;
  revisionCount: number;
  atRisk: number;
  bookings: number;
}) {
  const te = variant === "travel_expert";
  if (te) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <KpiCard
        label="New from qualification"
        value={teSales?.newFromQualificationToday ?? 0}
        hint="today"
      />
      <KpiCard
        label="Quotes to send"
        value={teSales?.quotesToSend ?? quoteCount}
        hint="Within 24 h of handover"
        tone={(teSales?.quotesToSend ?? 0) > 0 ? "warning" : "default"}
      />
      <KpiCard
        label="Changes requested"
        value={teSales?.changesRequested ?? revisionCount}
        hint="Revise and resend"
        tone={(teSales?.changesRequested ?? revisionCount) > 0 ? "danger" : "default"}
      />
      <KpiCard
        label="Awaiting reply"
        value={teSales?.awaitingReply ?? 0}
        hint="Sent · not accepted yet"
      />
      <KpiCard
        label="Bookings need you"
        value={kpis?.bookingsNeedYou ?? bookings}
        hint={atRisk > 0 ? `${atRisk} at-risk deals` : "Payments · docs"}
        tone={bookings > 0 ? "warning" : "default"}
      />
    </div>
  );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
      <KpiCard
        label="Overdue follow-ups"
        value={kpis?.overdue ?? counts?.overdue ?? 0}
        hint="From My Day queue"
        tone="danger"
      />
      <KpiCard
        label="Due today"
        value={kpis?.dueToday ?? counts?.dueToday ?? 0}
        hint="Traveller next steps"
        tone="warning"
      />
      <KpiCard
        label="Quotes in flight"
        value={kpis?.quoteActive ?? quoteCount}
        hint="Draft / sent"
      />
      <KpiCard
        label="Changes requested"
        value={revisionCount}
        hint="Needs revision"
        tone={revisionCount > 0 ? "danger" : "default"}
      />
      <KpiCard
        label="Bookings need you"
        value={kpis?.bookingsNeedYou ?? bookings}
        hint={atRisk > 0 ? `${atRisk} at-risk deals` : "Ops + payments"}
        tone={bookings > 0 ? "warning" : "default"}
      />
      <KpiCard
        label="SLA hit rate"
        value={kpis?.slaHitRatePct != null ? `${kpis.slaHitRatePct}%` : "—"}
        hint={`${kpis?.slaBreached ?? 0} breached`}
      />
    </div>
  );
}

function TeamTable({ rows }: { rows: CrmReportsDashboard["team"] }) {
  return (
    <section className="crm-card overflow-hidden">
      <h2 className="font-display m-0 border-b border-[var(--crm-line)] px-6 py-4 text-lg font-bold">
        Team snapshot
      </h2>
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="crm-muted border-b border-[var(--crm-line)]">
            <th className="px-6 py-2 font-semibold">Agent</th>
            <th className="px-3 py-2 font-semibold">Open leads</th>
            <th className="px-3 py-2 font-semibold">Tasks done today</th>
            <th className="px-3 py-2 font-semibold">XP · Level</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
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
  );
}

function FunnelSection({ funnel }: { funnel: CrmReportsDashboard["funnel"] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <CrmFunnelBars
        title={`Disposition outcomes (${funnel.days}d)`}
        items={funnel.outcomes.slice(0, 10).map((o) => ({
          label: o.outcome,
          count: o.count,
        }))}
      />
      {funnel.stages?.length ? (
        <CrmFunnelBars
          title="New travellers by stage"
          items={funnel.stages.slice(0, 10).map((s) => ({
            label: `${s.stage} · ${s.status}`,
            count: s.count,
          }))}
        />
      ) : null}
    </div>
  );
}

function QuotesSection({ deals }: { deals: DealRecord[] }) {
  return (
    <section className="crm-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 pt-5 pb-3">
        <h2 className="font-display m-0 text-xl font-bold">My quotes (deals)</h2>
        <Link href="/admin/crm/requests" className="text-sm font-semibold text-[var(--crm-accent)]">
          Open pipeline
        </Link>
      </div>
      {deals.length === 0 ? (
        <p className="crm-muted px-6 pb-6 text-sm">No active quote work on your deals.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-y border-[var(--crm-line)] text-[var(--crm-ink-muted)]">
                <th className="px-6 py-2 font-semibold">Traveller</th>
                <th className="px-3 py-2 font-semibold">Destination</th>
                <th className="px-3 py-2 font-semibold">Status</th>
                <th className="px-3 py-2 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {deals.map((d) => (
                <tr key={d.id} className="border-b border-[var(--crm-line)] last:border-0">
                  <td className="px-6 py-3 font-semibold">{d.contactName}</td>
                  <td className="crm-muted px-3 py-3">{d.destinationLabel || "—"}</td>
                  <td className="px-3 py-3">{d.status.replace(/_/g, " ")}</td>
                  <td className="px-3 py-3 text-right">
                    <Link
                      href={`/admin/crm/requests/${d.id}`}
                      className="font-semibold text-[var(--crm-accent)]"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function BookingsStrip({
  items,
}: {
  items: CrmMyDayPayload["bookingsNeedYou"];
}) {
  return (
    <section className="crm-card p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-display m-0 text-xl font-bold">Bookings need you</h2>
        <Link href="/admin/crm/bookings" className="text-sm font-semibold text-[var(--crm-accent)]">
          All bookings
        </Link>
      </div>
      {items.length === 0 ? (
        <p className="crm-muted m-0 text-sm">Nothing urgent from trip operations.</p>
      ) : (
        <ul className="m-0 grid gap-2 p-0 sm:grid-cols-2">
          {items.slice(0, 4).map((b) => (
            <li key={b.tripOperationId} className="list-none rounded-xl border border-[var(--crm-line)] p-3">
              <b className="text-sm">{b.contactName}</b>
              <p className="crm-muted m-0 mt-1 text-[13px]">
                {b.destinationLabel} · {b.reason}
              </p>
              <Link
                href={`/admin/crm/operations/${b.tripOperationId}`}
                className="mt-2 inline-block text-xs font-semibold text-[var(--crm-accent)]"
              >
                View trip op
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
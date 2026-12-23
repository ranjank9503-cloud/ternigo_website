"use client";

import { CrmTableRowsSkeleton } from "@/components/admin/crm/fm0/CrmLoading";
import CrmPage from "@/components/admin/crm/CrmPage";
import { fetchDeals, fetchLeadAttributionSummary, type DealRecord } from "@/lib/adminCrmApi";
import {
  LEAD_CHANNEL_OPTIONS,
  leadChannelLabel,
  resolveLeadAttribution,
} from "@/lib/leadAttribution";
import {
  DEAL_STATUS_LABELS,
  PIPELINE_BUCKETS,
  dealSlaIndicators,
  dealStatusBadgeClass,
} from "@/lib/dealWorkflow";
import LeadScoreTooltip from "@/components/admin/crm/LeadScoreTooltip";
import { LEAD_TIER_LABELS, leadTierBadgeClass } from "@/lib/leadScore";
import { selectedItinerarySummary } from "@/lib/dealItinerary";
import { BUDGET_LABELS } from "@/components/planner/plannerLabels";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatInrPaise(paise: number) {
  if (!paise) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

function tokenStatusLabel(row: DealRecord) {
  if (row.tokenStatus === "paid") {
    return { text: `Paid ${formatInrPaise(row.tokenAmountPaise ?? 0)}`, className: "text-emerald-800" };
  }
  if (row.tokenStatus === "pending") {
    return {
      text: `Pending ${formatInrPaise(row.tokenAmountPaise ?? 0)}`,
      className: "text-amber-800",
    };
  }
  return { text: "Not sent", className: "text-slate-400" };
}

export default function CrmRequestsPage() {
  const [deals, setDeals] = useState<DealRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [channelFilter, setChannelFilter] = useState("");
  const [query, setQuery] = useState("");
  const [attribution, setAttribution] = useState<{
    total: number;
    byChannel: Record<string, number>;
    utmSources: { source: string; count: number }[];
  } | null>(null);

  useEffect(() => {
    fetchLeadAttributionSummary()
      .then(setAttribution)
      .catch(() => setAttribution(null));
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchDeals({
      status: statusFilter || undefined,
      q: query || undefined,
      channel: channelFilter || undefined,
    })
      .then(setDeals)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."))
      .finally(() => setLoading(false));
  }, [statusFilter, channelFilter, query]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const bucket of PIPELINE_BUCKETS) {
      map[bucket.key] = deals.filter((d) => bucket.statuses.includes(d.status)).length;
    }
    return map;
  }, [deals]);

  return (
    <CrmPage
      title="Deal pipeline"
      description="Quotes, itinerary options, and payments per deal. Dispositions also log on the linked traveller profile."
      actions={
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/crm/leads" className="crm-btn-quiet max-lg:hidden">
            Traveller leads
          </Link>
          <Link href="/admin/crm/leads/new" className="crm-btn-primary max-lg:hidden">
            + New lead
          </Link>
        </div>
      }
    >
      {error ? <p className="mb-4 text-sm text-[var(--crm-danger)]">{error}</p> : null}

      <p className="mb-4 text-sm text-[var(--crm-ink-muted)]">
        <Link href="/admin/crm/leads" className="font-semibold text-[var(--crm-accent)]">
          My leads (traveller view)
        </Link>
        {" · "}
        <Link href="/admin/crm/leads/board" className="font-semibold text-[var(--crm-accent)]">
          Kanban board
        </Link>
      </p>

      {attribution ? (
        <section className="crm-card mb-6 p-4">
          <h3 className="text-sm font-semibold text-[var(--crm-ocean)]">Lead sources</h3>
          <p className="mt-1 text-xs text-slate-500">
            {attribution.total} leads · UTM captured on homepage, planner, and booking flows
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["homepage", "planner", "booking", "manual"] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setChannelFilter(channelFilter === key ? "" : key)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  channelFilter === key
                    ? "bg-ocean text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {leadChannelLabel(key)} · {attribution.byChannel[key] ?? 0}
              </button>
            ))}
          </div>
          {attribution.utmSources.length > 0 ? (
            <p className="mt-3 text-xs text-slate-600">
              Top UTM sources:{" "}
              {attribution.utmSources
                .slice(0, 5)
                .map((u) => `${u.source} (${u.count})`)
                .join(" · ")}
            </p>
          ) : null}
        </section>
      ) : null}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PIPELINE_BUCKETS.map((bucket) => (
          <div key={bucket.key} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              {bucket.label}
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{counts[bucket.key] ?? 0}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link
          href="/admin/crm/leads/new"
          className="rounded-lg bg-coral px-4 py-2 text-sm font-semibold text-white hover:bg-coral-hover"
        >
          + Create lead
        </Link>
        <input
          type="search"
          placeholder="Search name, phone, destination, deal#…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-w-[220px] flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        >
          {LEAD_CHANNEL_OPTIONS.map((opt) => (
            <option key={opt.value || "all"} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          {Object.entries(DEAL_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <CrmTableRowsSkeleton rows={10} />
      ) : (
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Deal</th>
              <th className="px-4 py-3 font-medium">Source</th>
              <th className="px-4 py-3 font-medium">Contact</th>
              <th className="px-4 py-3 font-medium">Trip</th>
              <th className="px-4 py-3 font-medium">Score</th>
              <th className="px-4 py-3 font-medium">Token</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">SLA</th>
              <th className="px-4 py-3 font-medium">Next follow-up</th>
            </tr>
          </thead>
          <tbody>
            {deals.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-slate-500">
                  No deals yet. New inquiries and bookings create pipeline deals automatically.
                </td>
              </tr>
            ) : (
              deals.map((row) => {
                const itineraryLine = selectedItinerarySummary(row);
                const overdue =
                  row.nextFollowUpAt && new Date(row.nextFollowUpAt) < new Date();
                const attr = resolveLeadAttribution(row);
                const token = tokenStatusLabel(row);
                return (
                  <tr key={row.id} className="border-b border-slate-100 hover:bg-slate-50/80">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Link
                        href={`/admin/crm/requests/${row.id}`}
                        className="font-semibold text-sky-600 hover:underline"
                      >
                        DEAL-{String(row.dealNumber).padStart(4, "0")}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p className="font-medium text-slate-800">
                        {leadChannelLabel(attr.channel ?? "", attr.manualSource)}
                      </p>
                      {attr.utmSource ? (
                        <p className="text-slate-500">utm: {attr.utmSource}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{row.contactName || "—"}</p>
                      {row.contactPhone ? <p className="text-slate-600">{row.contactPhone}</p> : null}
                    </td>
                    <td className="px-4 py-3">
                      <p>{row.destinationLabel || "—"}</p>
                      {itineraryLine ? (
                        <p className="text-xs font-medium text-slate-700">{itineraryLine}</p>
                      ) : null}
                      <p className="text-xs text-slate-500">
                        {[
                          row.travelStyle,
                          row.duration,
                          row.travelers ? `${row.travelers} travellers` : null,
                          row.tripContext?.slots?.budgetBand
                            ? BUDGET_LABELS[row.tripContext.slots.budgetBand] ??
                              row.tripContext.slots.budgetBand
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {row.leadScoreFinal != null ? (
                        <LeadScoreTooltip
                          deal={row}
                          storedFinal={row.leadScoreFinal}
                          placement="auto"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-900 underline decoration-dotted decoration-slate-300">
                              {row.leadScoreFinal}
                            </p>
                            {row.leadTier ? (
                              <span
                                className={`mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${leadTierBadgeClass(row.leadTier)}`}
                              >
                                {LEAD_TIER_LABELS[row.leadTier] ?? row.leadTier}
                              </span>
                            ) : null}
                          </div>
                        </LeadScoreTooltip>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className={`px-4 py-3 text-xs font-medium ${token.className}`}>
                      {token.text}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${dealStatusBadgeClass(row.status)}`}
                      >
                        {DEAL_STATUS_LABELS[row.status] ?? row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {dealSlaIndicators(row).map((tag) => (
                          <span
                            key={tag.key}
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${tag.className}`}
                          >
                            {tag.label}
                          </span>
                        ))}
                        {dealSlaIndicators(row).length === 0 ? (
                          <span className="text-slate-400">—</span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {row.status === "ON_HOLD" && row.wakeUpDate ? (
                        <span className="text-violet-700">Wake {formatWhen(row.wakeUpDate)}</span>
                      ) : row.nextFollowUpAt ? (
                        <span className={overdue ? "font-semibold text-rose-600" : "text-slate-600"}>
                          {formatWhen(row.nextFollowUpAt)}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      )}
    </CrmPage>
  );
}

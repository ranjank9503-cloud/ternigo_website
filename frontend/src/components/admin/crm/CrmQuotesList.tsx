"use client";

import { fetchDeals, type DealRecord } from "@/lib/adminCrmApi";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

const QUOTE_STATUSES = new Set([
  "QUOTE_IN_PROGRESS",
  "PROPOSAL_SENT",
  "REVISION_REQUESTED",
  "PAYMENT_PENDING",
]);

const FILTER_TABS = [
  { id: "all", label: "All open" },
  { id: "QUOTE_IN_PROGRESS", label: "Draft" },
  { id: "PROPOSAL_SENT", label: "Sent" },
  { id: "REVISION_REQUESTED", label: "Changes requested" },
  { id: "PAYMENT_PENDING", label: "Payment pending" },
] as const;

function statusChip(status: string) {
  if (status === "REVISION_REQUESTED") {
    return { label: "Changes requested", cls: "bg-[#fdecea] text-[var(--crm-danger)]" };
  }
  if (status === "PROPOSAL_SENT") {
    return { label: "Sent", cls: "bg-[var(--crm-soft)] text-[var(--crm-ink)]" };
  }
  if (status === "PAYMENT_PENDING") {
    return { label: "Payment pending", cls: "bg-[#fff4e0] text-[var(--crm-warning)]" };
  }
  return { label: "Draft", cls: "bg-[var(--crm-soft)] text-[var(--crm-ocean)]" };
}

export default function CrmQuotesList() {
  const [deals, setDeals] = useState<DealRecord[]>([]);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const [q, setQ] = useState("");

  const load = useCallback(() => {
    fetchDeals()
      .then((rows) => setDeals(rows.filter((d) => QUOTE_STATUSES.has(d.status))))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const needle = q.trim().toLowerCase();

  const tabs = useMemo(() => {
    const counts: Record<string, number> = { all: deals.length };
    for (const d of deals) {
      counts[d.status] = (counts[d.status] ?? 0) + 1;
    }
    return counts;
  }, [deals]);

  const visible = useMemo(() => {
    let list = filter === "all" ? deals : deals.filter((d) => d.status === filter);
    if (needle) {
      list = list.filter((d) => {
        const hay = [d.contactName, d.destinationLabel, String(d.dealNumber), d.assignedTo]
          .join(" ")
          .toLowerCase();
        return hay.includes(needle);
      });
    }
    return list;
  }, [deals, filter, needle]);

  return (
    <div className="flex flex-col gap-4">
      <label className="flex max-w-lg items-center gap-2 rounded-full border border-[var(--crm-line-strong)] bg-[var(--crm-surface)] px-3.5 py-2 text-sm">
        <span className="crm-muted shrink-0">Search</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Traveller, journey or quote ID"
          className="min-w-0 flex-1 border-0 bg-transparent text-[15px] outline-none"
        />
      </label>

      <div className="flex flex-wrap gap-2.5" role="tablist" aria-label="Quote status">
        {FILTER_TABS.map(({ id, label }) => {
          const count = tabs[id] ?? 0;
          if (id !== "all" && count === 0) return null;
          return (
            <FilterChip
              key={id}
              active={filter === id}
              onClick={() => setFilter(id)}
              label={`${label} · ${count}`}
            />
          );
        })}
      </div>

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

      <div className="crm-card overflow-hidden">
        {visible.length === 0 ? (
          <p className="crm-muted px-6 py-10 text-center text-sm">
            No active quotes on deals. Open a lead and use the quote builder to draft a proposal.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--crm-line)] text-[13px] font-semibold text-[var(--crm-ink-muted)]">
                  <th className="px-6 py-3">Traveller</th>
                  <th className="px-3 py-3">Journey</th>
                  <th className="px-3 py-3">Quote</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Owner</th>
                  <th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody>
                {visible.map((d) => {
                  const chip = statusChip(d.status);
                  return (
                    <tr key={d.id} className="border-b border-[var(--crm-line)] last:border-0 hover:bg-[#f8fafc]">
                      <td className="px-6 py-3 font-bold">{d.contactName}</td>
                      <td className="crm-muted px-3 py-3">
                        {[d.destinationLabel, d.departureDate?.slice(0, 10), d.travelers ? `${d.travelers} pax` : null]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </td>
                      <td className="crm-muted px-3 py-3 tabular-nums">#{d.dealNumber}</td>
                      <td className="px-3 py-3">
                        <span className={`crm-chip h-[26px] min-h-0 ${chip.cls}`}>{chip.label}</span>
                      </td>
                      <td className="crm-muted px-3 py-3">{d.assignedTo}</td>
                      <td className="px-3 py-3 text-right">
                        {d.status === "REVISION_REQUESTED" ? (
                          <Link
                            href={`/admin/crm/quotes/${d.id}/revise`}
                            className="font-semibold text-[var(--crm-danger)]"
                          >
                            Revise quote
                          </Link>
                        ) : (
                          <>
                            <Link
                              href={`/admin/crm/quotes/${d.id}/flow`}
                              className="mr-3 font-semibold text-[var(--crm-ink-muted)]"
                            >
                              Flow
                            </Link>
                            <Link
                              href={`/admin/crm/quotes/${d.id}/build`}
                              className="font-semibold text-[var(--crm-accent)]"
                            >
                              Open builder
                            </Link>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="crm-muted m-0 text-[13px]">
        Q0–Q6 quote versions and margin approval ship on this builder; deal pipeline remains available for
        transitions and disposition.
      </p>
    </div>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`crm-chip h-9 min-h-0 cursor-pointer border-0 px-3.5 ${
        active ? "bg-[var(--crm-ink)] text-white" : "bg-[var(--crm-soft)] text-[var(--crm-ink)]"
      }`}
    >
      {label}
    </button>
  );
}
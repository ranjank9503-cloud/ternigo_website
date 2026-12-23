"use client";

import { CrmTableRowsSkeleton } from "@/components/admin/crm/fm0/CrmLoading";
import CrmPage from "@/components/admin/crm/CrmPage";
import { fetchAtRiskDeals, type DealRecord } from "@/lib/adminCrmApi";
import { DEAL_STATUS_LABELS, dealSlaIndicators, dealStatusBadgeClass } from "@/lib/dealWorkflow";
import Link from "next/link";
import { useEffect, useState } from "react";

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function CrmAtRiskPage() {
  const [deals, setDeals] = useState<DealRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    fetchAtRiskDeals()
      .then(setDeals)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <CrmPage
      title="At risk"
      description="Deals flagged by the SLA worker (follow-up overdue 2h+). First-touch breaches appear on assigned deals in Request management."
    >
      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}

      {loading ? (
        <CrmTableRowsSkeleton rows={5} />
      ) : (
      <div className="space-y-2">
        {deals.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-slate-500">
            No at-risk deals right now.
          </p>
        ) : (
          deals.map((deal) => (
            <Link
              key={deal.id}
              href={`/admin/crm/requests/${deal.id}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-white px-4 py-3 transition hover:shadow-sm"
            >
              <div>
                <p className="font-semibold text-slate-900">
                  DEAL-{String(deal.dealNumber).padStart(4, "0")} · {deal.contactName || "Lead"}
                </p>
                <p className="text-sm text-slate-600">{deal.destinationLabel}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Assigned: {deal.assignedTo || "—"}
                  {deal.atRiskAt ? ` · Flagged ${formatWhen(deal.atRiskAt)}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${dealStatusBadgeClass(deal.status)}`}
                >
                  {DEAL_STATUS_LABELS[deal.status] ?? deal.status}
                </span>
                {dealSlaIndicators(deal).map((tag) => (
                  <span
                    key={tag.key}
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${tag.className}`}
                  >
                    {tag.label}
                  </span>
                ))}
              </div>
            </Link>
          ))
        )}
      </div>
      )}
    </CrmPage>
  );
}

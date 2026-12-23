"use client";

import CrmQuoteWorkspaceNav from "@/components/admin/crm/CrmQuoteWorkspaceNav";
import { fetchDealDetail, type DealDetail } from "@/lib/adminCrmApi";
import { formatQuoteInr } from "@/lib/crm/quoteApproval";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

function statusChip(status: string, approval?: string) {
  if (approval === "pending") return { label: "Approval pending", cls: "crm-chip--today" };
  if (status === "SENT") return { label: "Sent · frozen", cls: "bg-[var(--crm-soft)] text-[var(--crm-ink)]" };
  if (status === "ACCEPTED") return { label: "Accepted", cls: "bg-[#e3f4f2] text-[var(--crm-success)]" };
  if (status === "DRAFT") return { label: "Draft", cls: "bg-[var(--crm-mist)] text-[var(--crm-ink)]" };
  if (status === "SUPERSEDED") return { label: "Superseded", cls: "bg-[var(--crm-soft)] text-[var(--crm-ink-muted)]" };
  return { label: status, cls: "bg-[var(--crm-soft)] text-[var(--crm-ink-muted)]" };
}

export default function CrmQuoteCompareView({ dealId }: { dealId: string }) {
  const [detail, setDetail] = useState<DealDetail | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setDetail(await fetchDealDetail(dealId));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load.");
    }
  }, [dealId]);

  useEffect(() => {
    void load();
  }, [load]);

  const proposals = detail?.proposals ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display m-0 text-[28px] font-bold">Versions &amp; compare</h1>
          <p className="crm-muted m-0 mt-1 text-sm">Frozen on send — traveller always sees one active version.</p>
        </div>
        <Link href={`/admin/crm/quotes/${dealId}/build`} className="crm-btn-quiet text-sm no-underline">
          + New version
        </Link>
      </div>

      <CrmQuoteWorkspaceNav dealId={dealId} />
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

      <section className="crm-card overflow-hidden">
        {proposals.length === 0 ? (
          <p className="crm-muted px-6 py-10 text-center text-sm">No quote versions yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--crm-line)] text-left text-[13px] font-semibold text-[var(--crm-ink-muted)]">
                  <th className="px-4 py-2.5">Version</th>
                  <th className="px-4 py-2.5">Quote ID</th>
                  <th className="px-4 py-2.5">Sell</th>
                  <th className="px-4 py-2.5">Margin</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Sent</th>
                </tr>
              </thead>
              <tbody>
                {proposals.map((p) => {
                  const chip = statusChip(p.status, p.approvalStatus);
                  return (
                    <tr key={p.id} className="border-b border-[var(--crm-line)] last:border-0">
                      <td className="px-4 py-3 font-semibold">v{p.version}</td>
                      <td className="px-4 py-3">{p.quoteNumber ?? "—"}</td>
                      <td className="px-4 py-3 tabular-nums">{formatQuoteInr(p.amountPaise)}</td>
                      <td className="px-4 py-3 tabular-nums">
                        {p.marginPercent != null ? `${p.marginPercent}%` : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`crm-chip h-[26px] min-h-0 ${chip.cls}`}>{chip.label}</span>
                      </td>
                      <td className="px-4 py-3 crm-muted">
                        {p.sentAt ? new Date(p.sentAt).toLocaleDateString("en-IN") : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
"use client";

import type { DealDetail } from "@/lib/adminCrmApi";
import { formatQuoteInr } from "@/lib/crm/quoteApproval";
import Link from "next/link";

export default function CrmJourneyQuoteTab({
  dealId,
  detail,
}: {
  dealId: string | null;
  detail: DealDetail | null;
}) {
  if (!dealId) {
    return (
      <p className="crm-muted text-sm">Link a won deal to this journey to manage quotes here.</p>
    );
  }

  const proposals = detail?.proposals ?? [];
  const active = proposals.find((p) => p.status === "SENT") ?? proposals[0] ?? null;

  return (
    <div className="flex flex-col gap-5">
      <p className="crm-muted m-0 text-sm">
        Quote workspace for deal #{detail?.deal.dealNumber} · use builder for itinerary, send tab for
        Q2 traveller preview.
      </p>
      <JourneyQuoteSummary proposal={active} />
      <div className="flex flex-wrap gap-2">
        <Link href={`/admin/crm/quotes/${dealId}/build`} className="crm-btn-primary text-sm no-underline">
          Open quote builder
        </Link>
        <Link href={`/admin/crm/quotes/${dealId}/send`} className="crm-btn-secondary text-sm no-underline">
          Review &amp; send
        </Link>
        <Link href={`/admin/crm/quotes/${dealId}/compare`} className="crm-btn-quiet text-sm no-underline">
          Versions
        </Link>
      </div>
      {proposals.length > 1 ? (
        <section className="crm-card overflow-hidden">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--crm-line)] text-left text-[13px] text-[var(--crm-ink-muted)]">
                <th className="px-4 py-2">Version</th>
                <th className="px-4 py-2">Sell</th>
                <th className="px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {proposals.map((p) => (
                <tr key={p.id} className="border-b border-[var(--crm-line)] last:border-0">
                  <td className="px-4 py-2 font-semibold">
                    {p.quoteNumber ?? `v${p.version}`}
                  </td>
                  <td className="px-4 py-2 tabular-nums">{formatQuoteInr(p.amountPaise)}</td>
                  <td className="px-4 py-2">{p.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </div>
  );
}

function JourneyQuoteSummary({
  proposal: p,
}: {
  proposal: {
    version: number;
    quoteNumber?: string | null;
    amountPaise: number;
    marginPercent?: number | null;
    status: string;
    approvalStatus?: string;
  } | null;
}) {
  if (!p) {
    return (
      <section className="crm-card p-6">
        <p className="crm-muted m-0 text-sm">No quote versions on the linked deal yet.</p>
      </section>
    );
  }
  return (
    <section className="crm-card grid gap-3 p-6 sm:grid-cols-3">
      <div className="flex flex-col gap-1">
        <span className="crm-muted text-[13px] font-semibold">Active version</span>
        <b className="text-lg text-[var(--crm-ink)]">{p.quoteNumber ?? `v${p.version}`}</b>
        <span className="crm-muted text-sm">{p.status}</span>
      </div>
      <div>
        <span className="crm-muted text-[13px] font-semibold">Sell</span>
        <b className="block text-lg tabular-nums">{formatQuoteInr(p.amountPaise)}</b>
      </div>
      <div>
        <span className="crm-muted text-[13px] font-semibold">Margin</span>
        <b className="block text-lg">{p.marginPercent != null ? `${p.marginPercent}%` : "—"}</b>
        {p.approvalStatus === "pending" ? (
          <span className="crm-chip crm-chip--today mt-1 h-[24px] min-h-0 text-xs">Approval pending</span>
        ) : null}
      </div>
    </section>
  );
}
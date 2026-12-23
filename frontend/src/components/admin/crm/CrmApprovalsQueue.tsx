"use client";

import {
  fetchDeals,
  fetchQuoteApprovals,
  fetchTravellersList,
  resolveQuoteApproval,
  type CrmTravellerRecord,
  type DealRecord,
  type QuoteApprovalRow,
} from "@/lib/adminCrmApi";
import { formatQuoteInr } from "@/lib/crm/quoteApproval";
import { resolveCrmRole } from "@/lib/crm/crmRole";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type ApprovalRow =
  | { kind: "handoff"; id: string; title: string; meta: string; href: string }
  | { kind: "quote"; id: string; title: string; meta: string; href: string }
  | { kind: "token"; id: string; title: string; meta: string; href: string };

export default function CrmApprovalsQueue() {
  const { profile } = useAdminAccess();
  const role = profile ? resolveCrmRole(profile) : "travel_expert";
  const [travellers, setTravellers] = useState<CrmTravellerRecord[]>([]);
  const [deals, setDeals] = useState<DealRecord[]>([]);
  const [marginApprovals, setMarginApprovals] = useState<QuoteApprovalRow[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    const scope = role === "admin" || role === "team_lead" ? "team" : "me";
    const marginPromise =
      role === "admin" || role === "team_lead"
        ? fetchQuoteApprovals()
        : Promise.resolve([] as QuoteApprovalRow[]);
    Promise.all([fetchTravellersList(scope), fetchDeals(), marginPromise])
      .then(([t, d, m]) => {
        setTravellers(t);
        setDeals(d);
        setMarginApprovals(m);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [role]);

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo((): ApprovalRow[] => {
    const out: ApprovalRow[] = [];
    for (const t of travellers) {
      if (t.handoffStatus === "pending_accept") {
        out.push({
          kind: "handoff",
          id: t.id,
          title: `Handoff · ${t.name}`,
          meta: `${t.stage} · Score ${t.score ?? "—"} · from ${t.ownerId}`,
          href: `/admin/crm/leads/${t.id}`,
        });
      }
    }
    for (const d of deals) {
      if (d.status === "REVISION_REQUESTED") {
        out.push({
          kind: "quote",
          id: d.id,
          title: `Quote revision · ${d.contactName}`,
          meta: `${d.destinationLabel} · assigned ${d.assignedTo}`,
          href: `/admin/crm/requests/${d.id}`,
        });
      }
      if (d.tokenStatus === "pending") {
        out.push({
          kind: "token",
          id: d.id,
          title: `Booking token · ${d.contactName}`,
          meta: `Deposit pending · deal #${d.dealNumber}`,
          href: `/admin/crm/requests/${d.id}`,
        });
      }
    }
    return out;
  }, [travellers, deals]);

  async function onMarginDecision(proposalId: string, decision: "approve" | "reject") {
    setBusyId(proposalId);
    setError("");
    try {
      await resolveQuoteApproval(proposalId, { decision });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusyId(null);
    }
  }

  if (role !== "admin" && role !== "team_lead") {
    return (
      <p className="crm-muted text-sm">
        Approvals are for team leads and admins. Discount/margin approval (Q6) ships with quote
        versioning — until then, use deal review for revisions and tokens.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

      {marginApprovals.length > 0 ? (
        <section className="crm-card overflow-hidden" aria-labelledby="q6-queue">
          <h2 id="q6-queue" className="font-display m-0 border-b border-[var(--crm-line)] px-5 py-4 text-lg font-bold">
            Quote margin / discount (Q6)
          </h2>
          <ul className="m-0 divide-y divide-[var(--crm-line)] p-0">
            {marginApprovals.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <KindBadge kind="quote" />
                <div className="min-w-0 flex-1">
                  <p className="m-0 font-semibold">
                    {row.contactName ?? "Traveller"} · {row.destinationLabel}
                  </p>
                  <p className="crm-muted m-0 text-[13px]">
                    {row.quoteNumber ?? `v${row.version}`} · {formatQuoteInr(row.amountPaise)} · margin{" "}
                    {row.marginPercent ?? "—"}% · discount {row.discountPercent ?? 0}% ·{" "}
                    {row.assignedTo}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link
                    href={`/admin/crm/quotes/${row.dealId}/send`}
                    className="crm-btn-quiet text-sm"
                  >
                    Review
                  </Link>
                  <button
                    type="button"
                    className="crm-btn-secondary text-sm"
                    disabled={busyId === row.id}
                    onClick={() => void onMarginDecision(row.id, "approve")}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="crm-btn-quiet text-sm text-[var(--crm-danger)]"
                    disabled={busyId === row.id}
                    onClick={() => void onMarginDecision(row.id, "reject")}
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="crm-card overflow-hidden">
        {rows.length === 0 ? (
          <p className="crm-muted px-6 py-10 text-center text-sm">Nothing waiting for approval.</p>
        ) : (
          <ul className="m-0 divide-y divide-[var(--crm-line)] p-0">
            {rows.map((row) => (
              <li key={`${row.kind}-${row.id}`} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <KindBadge kind={row.kind} />
                <div className="min-w-0 flex-1">
                  <p className="m-0 font-semibold text-[var(--crm-ink)]">{row.title}</p>
                  <p className="crm-muted m-0 text-[13px]">{row.meta}</p>
                </div>
                <Link href={row.href} className="crm-btn-quiet text-sm">
                  Review
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="crm-muted m-0 text-[13px]">
        Q6 uses proposal commercial fields on the linked deal. Send is blocked until margin/discount
        approvals are resolved.
      </p>
    </div>
  );
}

function KindBadge({ kind }: { kind: ApprovalRow["kind"] }) {
  const label =
    kind === "handoff" ? "Handoff" : kind === "quote" ? "Quote" : "Payment";
  const cls =
    kind === "handoff"
      ? "bg-[var(--crm-soft)] text-[var(--crm-ink)]"
      : kind === "quote"
        ? "bg-[#fdecea] text-[var(--crm-danger)]"
        : "bg-[#fff4e0] text-[var(--crm-warning)]";
  return (
    <span className={`inline-flex h-7 items-center rounded-full px-2.5 text-xs font-semibold ${cls}`}>
      {label}
    </span>
  );
}
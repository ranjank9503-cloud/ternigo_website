"use client";

import CrmQuoteApprovalCheck from "@/components/admin/crm/CrmQuoteApprovalCheck";
import CrmQuoteOptionsPanel from "@/components/admin/crm/CrmQuoteOptionsPanel";
import CrmQuoteWorkspaceNav from "@/components/admin/crm/CrmQuoteWorkspaceNav";
import DealCommercialPanel from "@/components/admin/crm/DealCommercialPanel";
import DealItineraryOptionsSection from "@/components/admin/crm/DealItineraryOptionsSection";
import {
  createDealProposal,
  fetchDealDetail,
  fetchJourneyByDealId,
  fetchTravellerForDeal,
  patchDealProposalCommercial,
  type CrmJourneyRecord,
  type CrmTravellerRecord,
  type DealDetail,
} from "@/lib/adminCrmApi";
import { formatQuoteInr } from "@/lib/crm/quoteApproval";
import { DEAL_STATUS_LABELS } from "@/lib/dealWorkflow";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const JOURNEY_STEPS = ["Planning", "Quote sent", "Confirmed", "Travelling", "Completed"] as const;

function stepIndex(status: string) {
  if (status === "CLOSED_WON") return 2;
  if (status === "PROPOSAL_SENT" || status === "PAYMENT_PENDING") return 1;
  if (status === "CLOSED_LOST") return 0;
  return 0;
}

export default function CrmQuoteBuilderView({ dealId }: { dealId: string }) {
  const [detail, setDetail] = useState<DealDetail | null>(null);
  const [traveller, setTraveller] = useState<CrmTravellerRecord | null>(null);
  const [journey, setJourney] = useState<CrmJourneyRecord | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [costInr, setCostInr] = useState("");
  const [discountPct, setDiscountPct] = useState("");
  const [commercialBusy, setCommercialBusy] = useState(false);

  const load = useCallback(async () => {
    if (!dealId) return;
    setLoading(true);
    setError("");
    try {
      const d = await fetchDealDetail(dealId);
      setDetail(d);
      const [t, j] = await Promise.all([
        fetchTravellerForDeal(dealId).catch(() => null),
        fetchJourneyByDealId(dealId).catch(() => null),
      ]);
      setTraveller(t);
      setJourney(j);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load quote.");
    } finally {
      setLoading(false);
    }
  }, [dealId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && !detail) {
    return <p className="crm-muted text-sm">Loading quote builder…</p>;
  }

  if (error && !detail) {
    return <p className="text-sm text-[var(--crm-danger)]">{error}</p>;
  }

  if (!detail) {
    return <p className="crm-muted text-sm">Deal not found.</p>;
  }

  const { deal } = detail;
  const draftProposal =
    detail.proposals.find((p) => p.status === "DRAFT") ?? detail.proposals[0] ?? null;
  const activeStep = stepIndex(deal.status);

  async function ensureDraft() {
    if (draftProposal) return draftProposal;
    const updated = await createDealProposal(dealId, {
      amountInr: deal.tokenAmountPaise ? deal.tokenAmountPaise / 100 : 100000,
    });
    setDetail(updated);
    return updated.proposals.find((p) => p.status === "DRAFT") ?? updated.proposals[0];
  }

  async function saveCommercial() {
    setCommercialBusy(true);
    setError("");
    try {
      const prop = await ensureDraft();
      if (!prop) throw new Error("Could not create draft.");
      const updated = await patchDealProposalCommercial(dealId, prop.id, {
        costInr: costInr ? Number(costInr) : undefined,
        discountPercent: discountPct ? Number(discountPct) : undefined,
      });
      setDetail(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setCommercialBusy(false);
    }
  }
  const subtitle = [
    deal.destinationLabel,
    deal.departureDate?.slice(0, 10),
    deal.travelers ? `${deal.travelers} adults` : null,
    `Deal #${deal.dealNumber}`,
    DEAL_STATUS_LABELS[deal.status] ?? deal.status,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-col gap-5">
      <nav className="text-sm" aria-label="Breadcrumb">
        {traveller ? (
          <Link href={`/admin/crm/leads/${traveller.id}`} className="font-semibold text-[var(--crm-accent)]">
            {traveller.name || deal.contactName}
          </Link>
        ) : (
          <span>{deal.contactName}</span>
        )}
        {journey ? <span className="crm-muted"> › {journey.journeyNumber}</span> : null}
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display m-0 text-[28px] font-bold leading-9">
            {deal.destinationLabel ? `Your ${deal.destinationLabel} journey` : "Quote builder"}
          </h1>
          <p className="crm-muted m-0 mt-1 text-sm">{subtitle}</p>
        </div>
        <ol
          aria-label="Journey status"
          className="m-0 flex list-none flex-wrap gap-1.5 p-0"
        >
          {JOURNEY_STEPS.map((label, i) => {
            const current = i === activeStep;
            const done = i < activeStep;
            return (
              <li
                key={label}
                aria-current={current ? "step" : undefined}
                className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${
                  current
                    ? "bg-[var(--crm-ink)] text-white"
                    : done
                      ? "bg-[#e3f4f2] text-[var(--crm-success)]"
                      : "border border-[var(--crm-line)] bg-white text-[var(--crm-ink-muted)]"
                }`}
              >
                {label}
              </li>
            );
          })}
        </ol>
      </div>

      <CrmQuoteWorkspaceNav dealId={dealId} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/admin/crm/quotes/${dealId}/send`}
          className="crm-btn-primary text-sm no-underline"
        >
          Review &amp; send →
        </Link>
        <Link
          href={`/admin/crm/requests/${dealId}`}
          className="text-sm font-semibold text-[var(--crm-accent)]"
        >
          Full deal pipeline →
        </Link>
        {error ? <p className="m-0 text-sm text-[var(--crm-danger)]">{error}</p> : null}
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <div className="crm-card min-w-0 flex-[2_1_560px] p-6 [&_section]:border-0 [&_section]:shadow-none [&_section]:p-0">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-display m-0 text-xl font-bold">Day by day</h2>
            <span className="crm-muted text-[13px]">
              Priced activities feed quote line-item margin (Q6)
            </span>
          </div>
          <DealItineraryOptionsSection detail={detail} onUpdated={setDetail} />
          <section className="mt-6 border-t border-[var(--crm-line)] pt-6" aria-label="Quote options A B C">
            <h2 className="font-display m-0 text-lg font-bold">Options A / B / C</h2>
            <p className="crm-muted mt-1 text-[13px]">
              Snapshotted on the active quote version from itinerary variants (max three).
            </p>
            <div className="mt-3">
              <CrmQuoteOptionsPanel
                dealId={dealId}
                bundle={detail.crmQuote}
                onUpdated={(crmQuote) => setDetail({ ...detail, crmQuote })}
              />
            </div>
          </section>
        </div>

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <div className="crm-card p-6 [&_section]:mt-0 [&_section]:border-0 [&_section]:p-0">
            <h2 className="font-display m-0 text-lg font-bold">Price summary</h2>
            <p className="crm-muted mt-2 text-[13px]">
              Travellers see sell price only. Cost and margin stay internal until quote versions ship.
            </p>
            <div className="mt-4">
              <DealCommercialPanel detail={detail} onUpdated={setDetail} />
            </div>
          </div>

          <section className="crm-card p-6" aria-label="Quote commercial">
            <h2 className="font-display m-0 text-lg font-bold">Cost &amp; margin</h2>
            <p className="crm-muted mt-1 text-[13px]">
              {draftProposal
                ? `${draftProposal.quoteNumber ?? `v${draftProposal.version}`} · sell ${formatQuoteInr(draftProposal.amountPaise)}`
                : "Create a draft version to set commercial fields."}
            </p>
            <label className="mt-3 block text-sm font-semibold">
              Internal cost (INR)
              <input
                className="crm-input mt-1 w-full"
                type="number"
                value={costInr}
                placeholder={
                  draftProposal?.costPaise ? String(draftProposal.costPaise / 100) : "e.g. 380000"
                }
                onChange={(e) => setCostInr(e.target.value)}
              />
            </label>
            <label className="mt-3 block text-sm font-semibold">
              Discount %
              <input
                className="crm-input mt-1 w-full"
                type="number"
                min={0}
                max={100}
                value={discountPct}
                placeholder={String(draftProposal?.discountPercent ?? 0)}
                onChange={(e) => setDiscountPct(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="crm-btn-secondary mt-3 w-full text-sm"
              disabled={commercialBusy}
              onClick={() => void saveCommercial()}
            >
              {commercialBusy ? "Saving…" : "Save commercial · run Q6 check"}
            </button>
            {!draftProposal ? (
              <button
                type="button"
                className="crm-btn-quiet mt-2 w-full text-sm"
                disabled={commercialBusy}
                onClick={() => void ensureDraft()}
              >
                Create draft quote version
              </button>
            ) : null}
          </section>
          <CrmQuoteApprovalCheck
            proposal={draftProposal}
            worstLineMarginPercent={detail.crmQuote?.worstLineMarginPercent}
          />
        </aside>
      </div>
    </div>
  );
}
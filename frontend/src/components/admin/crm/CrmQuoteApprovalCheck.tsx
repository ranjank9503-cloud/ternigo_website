"use client";

import type { DealProposal } from "@/lib/adminCrmApi";
import {
  QUOTE_DISCOUNT_LIMIT_PCT,
  QUOTE_MARGIN_FLOOR_PCT,
  quoteApprovalState,
} from "@/lib/crm/quoteApproval";

export default function CrmQuoteApprovalCheck({
  proposal,
  worstLineMarginPercent,
}: {
  proposal: DealProposal | null;
  worstLineMarginPercent?: number | null;
}) {
  const state = quoteApprovalState(proposal);
  const lineBreach =
    worstLineMarginPercent != null && worstLineMarginPercent < QUOTE_MARGIN_FLOOR_PCT;
  const chipClass = state.passed
    ? "bg-[#e3f4f2] text-[var(--crm-success)]"
    : state.pending
      ? "crm-chip--today"
      : "bg-[#fdecea] text-[var(--crm-danger)]";

  return (
    <section className="crm-card flex flex-col gap-2 p-5 text-sm" aria-labelledby="q6-check">
      <h2 id="q6-check" className="font-display m-0 text-base font-bold">
        Approval check (Q6)
      </h2>
      <p className="m-0">
        <span className={`crm-chip h-[26px] min-h-0 ${chipClass}`}>{state.label}</span>
      </p>
      <span className="crm-muted text-[13px]">
        Discount {state.discountPercent}% (limit {QUOTE_DISCOUNT_LIMIT_PCT}%) · margin{" "}
        {state.marginPercent != null ? `${state.marginPercent}%` : "—"} (floor {QUOTE_MARGIN_FLOOR_PCT}
        %)
      </span>
      {lineBreach ? (
        <span className="text-[13px] text-[var(--crm-danger)]">
          Itinerary line margin floor breached (worst {worstLineMarginPercent}%).
        </span>
      ) : null}
      <span className="crm-muted text-[13px]">
        If either limit is crossed, sending routes to your Team Lead first (4 h SLA).
      </span>
    </section>
  );
}
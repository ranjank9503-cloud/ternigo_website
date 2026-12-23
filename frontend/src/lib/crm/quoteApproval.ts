import type { DealProposal } from "@/lib/adminCrmApi";

export const QUOTE_DISCOUNT_LIMIT_PCT = 10;
export const QUOTE_MARGIN_FLOOR_PCT = 8;

export function quoteApprovalState(proposal: DealProposal | null | undefined) {
  if (!proposal) {
    return {
      passed: true,
      discountPercent: 0,
      marginPercent: null as number | null,
      label: "No draft version yet",
    };
  }
  const discount = proposal.discountPercent ?? 0;
  const margin = proposal.marginPercent ?? null;
  const pending = proposal.approvalStatus === "pending";
  const rejected = proposal.approvalStatus === "rejected";
  const approved = proposal.approvalStatus === "approved";
  const overDiscount = discount > QUOTE_DISCOUNT_LIMIT_PCT;
  const underMargin = margin != null && margin < QUOTE_MARGIN_FLOOR_PCT;
  const passed = !pending && !rejected && !overDiscount && !underMargin;

  let label = "Passed";
  if (pending) label = "Pending Team Lead approval";
  else if (rejected) label = "Rejected — revise commercial";
  else if (!passed) label = "Over limit — approval required";
  else if (approved) label = "Approved";

  return { passed, discountPercent: discount, marginPercent: margin, label, pending, rejected };
}

export function formatQuoteInr(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}
import { getSiteConfig, setSiteConfig } from "../siteConfig.js";
import { writeCrmAudit } from "./crmAudit.js";

export const SITE_KEY = "crm_ops_policies";

export const DEFAULT_CRM_OPS_POLICIES = {
  paymentSchedule: {
    depositPct: 25,
    priceHoldHours: 48,
    balanceDueDaysBeforeDeparture: 30,
    fullPaymentWithinDays: 30,
    tcsPct: 5,
    bankVerifyHours: 4,
    installmentOffsetsDays: [-45, -30, -14],
  },
  approvalLimits: {
    maxDiscountPctTe: 10,
    minMarginWithoutApprovalPct: 8,
    refundAdminAboveInr: 50000,
    amendmentTlBelowMarginPct: 8,
  },
  cancellationTiers: [
    { minDaysBefore: 60, feePct: 10, creditPct: 100, creditBonusPct: 10 },
    { minDaysBefore: 30, feePct: 25, creditPct: 90, creditBonusPct: 10 },
    { minDaysBefore: 15, feePct: 50, creditPct: 60, creditBonusPct: 0 },
    { minDaysBefore: 0, feePct: 100, creditPct: 0, creditBonusPct: 0 },
  ],
  reviewsReferrals: {
    publicReviewMinNps: 9,
    recoveryCallMaxNps: 6,
    referralCreditInr: 5000,
    referralPaidOn: "friend_journey_complete",
  },
  versionNote:
    "Placeholder tiers until finance/legal confirm. Changes are audited when saved from admin.",
};

function mergePolicies(raw) {
  if (!raw || typeof raw !== "object") {
    return structuredClone(DEFAULT_CRM_OPS_POLICIES);
  }
  return {
    ...DEFAULT_CRM_OPS_POLICIES,
    ...raw,
    paymentSchedule: {
      ...DEFAULT_CRM_OPS_POLICIES.paymentSchedule,
      ...(raw.paymentSchedule ?? {}),
    },
    approvalLimits: {
      ...DEFAULT_CRM_OPS_POLICIES.approvalLimits,
      ...(raw.approvalLimits ?? {}),
    },
    cancellationTiers: Array.isArray(raw.cancellationTiers)
      ? raw.cancellationTiers
      : DEFAULT_CRM_OPS_POLICIES.cancellationTiers,
    reviewsReferrals: {
      ...DEFAULT_CRM_OPS_POLICIES.reviewsReferrals,
      ...(raw.reviewsReferrals ?? {}),
    },
  };
}

export async function getCrmOpsPolicies() {
  const stored = await getSiteConfig(SITE_KEY);
  return mergePolicies(stored);
}

export async function setCrmOpsPolicies(patch, actorId = "") {
  const current = await getCrmOpsPolicies();
  const policies = mergePolicies({ ...current, ...patch });
  const ok = await setSiteConfig(SITE_KEY, policies);
  if (!ok) return { error: "Database not configured.", status: 503 };
  await writeCrmAudit({
    actorId,
    action: "crm_ops_policies_update",
    entityType: "site_config",
    entityId: SITE_KEY,
    after: { updatedAt: new Date().toISOString() },
  });
  return { policies };
}

export async function getAu9InstallmentOffsets() {
  const p = await getCrmOpsPolicies();
  const nums = (p.paymentSchedule.installmentOffsetsDays ?? [])
    .map((x) => Number(x))
    .filter((n) => Number.isFinite(n) && n < 0);
  return nums.length ? nums.sort((a, b) => a - b) : [-45, -30, -14];
}
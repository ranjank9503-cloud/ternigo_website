import type { CrmJourneyRecord, DealDetail } from "@/lib/adminCrmApi";

export type JourneyChecklistState = "done" | "warn" | "blocked" | "pending" | "locked";

export type JourneyChecklistItem = {
  id: string;
  title: string;
  detail: string;
  state: JourneyChecklistState;
  href?: string;
  actionLabel?: string;
};

export type JourneyProgressSegment = {
  id: string;
  label: string;
  sublabel: string;
  tone: "done" | "current" | "warn" | "muted";
};

function formatInrFromPaise(paise: number) {
  if (!paise) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

function tripStageRank(status: string | undefined): number {
  const order = [
    "C1_HANDOVER",
    "C2_SUPPLIERS",
    "C3_DOCUMENTS",
    "C4_PRE_DEPARTURE",
    "C5_ON_TRIP",
    "C6_POST_TRIP",
    "C7_COMPLETE",
    "C_CANCELLED",
  ];
  const idx = status ? order.indexOf(status) : -1;
  return idx >= 0 ? idx : 0;
}

export function buildJourneyProgressSegments(
  detail: DealDetail | null,
  journey: CrmJourneyRecord,
): JourneyProgressSegment[] {
  const deal = detail?.deal;
  const op = detail?.tripOperation;
  const paidPaise = (detail?.payments ?? [])
    .filter((p) => p.status === "PAID" || p.paidAt)
    .reduce((sum, p) => sum + (p.amountPaise ?? 0), 0);
  const tokenPaise = op?.tokenPaidPaise ?? deal?.tokenAmountPaise ?? 0;
  const depositDone = tokenPaise > 0 || paidPaise > 0;
  const quoteDone =
    deal?.status === "CLOSED_WON" ||
    ["Booked", "Travelling", "Complete"].includes(journey.journeyStatus);
  const stage = tripStageRank(op?.status);
  const partnersTone =
    stage >= tripStageRank("C2_SUPPLIERS") && stage < tripStageRank("C4_PRE_DEPARTURE")
      ? "current"
      : stage >= tripStageRank("C4_PRE_DEPARTURE")
        ? "done"
        : "muted";
  const docsTone =
    op?.status === "C3_DOCUMENTS"
      ? "warn"
      : stage > tripStageRank("C3_DOCUMENTS")
        ? "done"
        : "muted";

  return [
    {
      id: "quote",
      label: quoteDone ? "✓ Quote accepted" : "Quote",
      sublabel: quoteDone ? deal?.statusChangedAt?.slice(0, 10) ?? "" : "Pending win",
      tone: quoteDone ? "done" : "muted",
    },
    {
      id: "deposit",
      label: depositDone ? "✓ Deposit paid" : "Deposit",
      sublabel: depositDone ? formatInrFromPaise(tokenPaise || paidPaise) : "Not recorded",
      tone: depositDone ? "done" : "warn",
    },
    {
      id: "partners",
      label: `Partners · ops ${op?.status?.replace(/^C\d+_/, "") ?? "—"}`,
      sublabel: op?.assignedOps ? `Owner ${op.assignedOps}` : "Assign in trip ops",
      tone: partnersTone,
    },
    {
      id: "documents",
      label: "Documents & vouchers",
      sublabel: op?.status === "C3_DOCUMENTS" ? "In progress" : stage > tripStageRank("C3_DOCUMENTS") ? "Past docs stage" : "Not started",
      tone: docsTone,
    },
    {
      id: "balance",
      label: "Balance",
      sublabel: op?.totalSellingPaise
        ? `${formatInrFromPaise(Math.max(0, op.totalSellingPaise - paidPaise - tokenPaise))} remaining`
        : "Set on deal",
      tone: "muted",
    },
    {
      id: "vouchers",
      label: "Vouchers",
      sublabel: op?.voucherGeneratedAt ? "Generated" : "Locked until checklist green",
      tone: op?.voucherGeneratedAt ? "done" : "muted",
    },
    {
      id: "travel",
      label: "Travelling",
      sublabel: journey.departureDate ?? deal?.departureDate ?? "—",
      tone: op?.status === "C5_ON_TRIP" ? "current" : stage > tripStageRank("C5_ON_TRIP") ? "done" : "muted",
    },
  ];
}

export function buildJourneyChecklist(
  detail: DealDetail | null,
  journey: CrmJourneyRecord,
): JourneyChecklistItem[] {
  const dealId = journey.legacyDealId ?? detail?.deal?.id;
  const deal = detail?.deal;
  const op = detail?.tripOperation;
  const payments = detail?.payments ?? [];
  const paid = payments.filter((p) => p.status === "PAID" || p.paidAt);
  const paidPaise = paid.reduce((sum, p) => sum + (p.amountPaise ?? 0), 0);
  const tokenPaise = op?.tokenPaidPaise ?? deal?.tokenAmountPaise ?? 0;
  const depositDone = tokenPaise > 0 || paidPaise > 0;
  const stage = tripStageRank(op?.status);

  const dealHref = dealId ? `/admin/crm/requests/${dealId}` : undefined;
  const opsHref = op?.id ? `/admin/crm/operations/${op.id}` : undefined;

  const items: JourneyChecklistItem[] = [
    {
      id: "quote",
      title: "Quote accepted",
      detail:
        deal?.status === "CLOSED_WON"
          ? `Deal won · ${deal.selectedPackageLabel || "package TBD"}`
          : `Sales status: ${deal?.status ?? journey.journeyStatus}`,
      state: deal?.status === "CLOSED_WON" || journey.journeyStatus === "Booked" ? "done" : "pending",
      href: dealHref,
      actionLabel: "Open deal",
    },
    {
      id: "deposit",
      title: "Deposit received",
      detail: depositDone
        ? `${formatInrFromPaise(tokenPaise || paidPaise)} recorded`
        : "No token/deposit on file · create payment link on deal",
      state: depositDone ? "done" : "warn",
      href: dealHref,
      actionLabel: "Payments",
    },
    {
      id: "handover",
      title: "Ops handover",
      detail: op
        ? `TRIP-${String(op.opNumber).padStart(4, "0")} · ${op.status.replace(/^C\d+_/, "")}`
        : "Trip operation not created yet (win deal with trip context)",
      state: op ? (op.status === "C1_HANDOVER" ? "warn" : "done") : "blocked",
      href: opsHref,
      actionLabel: op ? "Trip ops" : undefined,
    },
    {
      id: "suppliers",
      title: "Partners & suppliers",
      detail:
        stage >= tripStageRank("C2_SUPPLIERS")
          ? op?.handoverNotes?.trim() || "Confirm hotels, DMC, and transfers in ops workspace"
          : "Unlocks after handover is accepted",
      state:
        stage >= tripStageRank("C4_PRE_DEPARTURE")
          ? "done"
          : stage >= tripStageRank("C2_SUPPLIERS")
            ? op?.status === "C2_SUPPLIERS"
              ? "warn"
              : "pending"
            : "locked",
      href: opsHref,
      actionLabel: "Manage",
    },
    {
      id: "documents",
      title: "Documents verified",
      detail:
        op?.status === "C3_DOCUMENTS"
          ? "Collect passports, visas, and extras in ops panel"
          : stage > tripStageRank("C3_DOCUMENTS")
            ? "Documents stage complete"
            : "Waiting on supplier confirmations",
      state:
        stage > tripStageRank("C3_DOCUMENTS")
          ? "done"
          : op?.status === "C3_DOCUMENTS"
            ? "warn"
            : "pending",
      href: opsHref,
      actionLabel: "Open",
    },
    {
      id: "balance",
      title: "Balance + TCS",
      detail:
        op?.totalSellingPaise != null
          ? `${formatInrFromPaise(Math.max(0, op.totalSellingPaise - paidPaise - tokenPaise))} remaining of ${formatInrFromPaise(op.totalSellingPaise)}`
          : "Set commercial total on deal or trip op",
      state: paidPaise + tokenPaise >= (op?.totalSellingPaise ?? 0) && (op?.totalSellingPaise ?? 0) > 0 ? "done" : "pending",
      href: dealHref,
      actionLabel: "Send link",
    },
    {
      id: "vouchers",
      title: "Vouchers & travel kit",
      detail: op?.voucherGeneratedAt
        ? `Generated ${op.voucherGeneratedAt.slice(0, 10)}`
        : "Unlocks when checklist lines above are green",
      state: op?.voucherGeneratedAt ? "done" : stage >= tripStageRank("C4_PRE_DEPARTURE") ? "pending" : "locked",
      href: opsHref,
      actionLabel: op?.voucherGeneratedAt ? "View" : undefined,
    },
  ];

  return items;
}

export function checklistIconClass(state: JourneyChecklistState): string {
  switch (state) {
    case "done":
      return "bg-[#e3f4f2] text-[var(--crm-success)]";
    case "warn":
      return "bg-[#fff4e0] text-[var(--crm-warning)]";
    case "blocked":
      return "bg-[#fdecea] text-[var(--crm-danger)]";
    case "locked":
      return "bg-[var(--crm-soft)] text-[var(--crm-ink-muted)]";
    default:
      return "bg-[var(--crm-soft)] text-[var(--crm-ink-muted)]";
  }
}

export function checklistIconGlyph(state: JourneyChecklistState): string {
  switch (state) {
    case "done":
      return "✓";
    case "warn":
      return "◷";
    case "blocked":
      return "!";
    case "locked":
      return "🔒";
    default:
      return "·";
  }
}

export function progressSegmentBarClass(tone: JourneyProgressSegment["tone"]): string {
  if (tone === "done") return "bg-[var(--crm-success)]";
  if (tone === "current") return "bg-[var(--crm-ink)]";
  if (tone === "warn") return "bg-[var(--crm-warning)]";
  return "bg-[var(--crm-line)]";
}
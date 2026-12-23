import type { DealDetail, DealPayment, OpsInstallment } from "@/lib/adminCrmApi";

export function formatJourneyInr(paise: number) {
  if (!paise) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

export function isPaymentPaid(p: DealPayment) {
  return p.status === "PAID" || Boolean(p.paidAt);
}

export type JourneyScheduleRow = {
  id: string;
  label: string;
  amountPaise: number;
  dueLabel: string;
  statusLabel: string;
  statusTone: "ok" | "up" | "today" | "muted";
  actionHref?: string;
  actionLabel?: string;
};

export function buildJourneyPaymentSummary(detail: DealDetail | null) {
  const op = detail?.tripOperation;
  const payments = detail?.payments ?? [];
  const paidFromLinks = payments.filter(isPaymentPaid).reduce((s, p) => s + p.amountPaise, 0);
  const tokenPaise = op?.tokenPaidPaise ?? 0;
  const received = tokenPaise > 0 ? tokenPaise : paidFromLinks;
  const totalPaise = op?.totalSellingPaise ?? 0;
  const outstanding = totalPaise > 0 ? Math.max(0, totalPaise - received) : 0;
  const tcsPaise = totalPaise > 0 ? Math.round(totalPaise * 0.05) : 0;
  const paidCount = payments.filter(isPaymentPaid).length;

  return { received, outstanding, totalPaise, tcsPaise, paidCount, payments };
}

function depositDueLabel(detail: DealDetail | null) {
  const deal = detail?.deal;
  if (deal?.statusChangedAt) {
    return new Date(deal.statusChangedAt).toLocaleDateString("en-IN", { dateStyle: "medium" });
  }
  return "On booking";
}

function balanceDueDate(detail: DealDetail | null): string | null {
  const dep =
    detail?.tripOperation?.departureDate ?? detail?.deal?.departureDate ?? null;
  if (!dep) return null;
  const d = new Date(dep);
  d.setDate(d.getDate() - 30);
  return d.toISOString().slice(0, 10);
}

export function buildPaymentSchedule(
  detail: DealDetail | null,
  installments: OpsInstallment[],
): JourneyScheduleRow[] {
  const { received, totalPaise, tcsPaise } = buildJourneyPaymentSummary(detail);
  const rows: JourneyScheduleRow[] = [];
  const dealId = detail?.deal?.id;

  if (installments.length > 0) {
    for (const inst of installments) {
      const awaiting = inst.status === "awaiting_verification";
      const paid = inst.status === "paid" || Boolean(inst.paidAt);
      const receipt = inst.receiptNumber ? ` · ${inst.receiptNumber}` : "";
      rows.push({
        id: inst.id,
        label: `Instalment`,
        amountPaise: inst.amountPaise,
        dueLabel: inst.dueDate
          ? new Date(inst.dueDate).toLocaleDateString("en-IN", { dateStyle: "medium" })
          : "—",
        statusLabel: paid
          ? `✓ Paid${inst.paidAt ? ` ${new Date(inst.paidAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}${receipt}`
          : awaiting
            ? `Verify transfer${inst.utrReference ? ` · UTR …${inst.utrReference.slice(-4)}` : ""}`
            : "Due",
        statusTone: paid ? "ok" : awaiting ? "today" : "up",
        actionLabel: awaiting ? "Verify" : undefined,
        actionHref: awaiting ? `#verify-${inst.id}` : undefined,
      });
    }
    return rows;
  }

  const depositPaise =
    received > 0
      ? received
      : totalPaise > 0
        ? Math.round(totalPaise * 0.25)
        : detail?.deal?.tokenAmountPaise ?? 0;
  const depositPaid = received > 0;

  if (depositPaise > 0 || totalPaise > 0) {
    rows.push({
      id: "deposit",
      label: "Deposit 25%",
      amountPaise: depositPaise,
      dueLabel: depositDueLabel(detail),
      statusLabel: depositPaid
        ? `✓ Paid${detail?.payments.find(isPaymentPaid)?.paidAt ? ` ${new Date(detail!.payments.find(isPaymentPaid)!.paidAt!).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}`
        : "Not received",
      statusTone: depositPaid ? "ok" : "today",
      actionHref: !depositPaid && dealId ? `/admin/crm/requests/${dealId}` : undefined,
      actionLabel: !depositPaid ? "Create link" : undefined,
    });
  }

  const balancePaise = totalPaise > 0 ? Math.max(0, totalPaise - received) : 0;
  if (balancePaise > 0) {
    const dueIso = balanceDueDate(detail);
    rows.push({
      id: "balance",
      label: "Balance",
      amountPaise: balancePaise,
      dueLabel: dueIso
        ? new Date(dueIso).toLocaleDateString("en-IN", { dateStyle: "medium" })
        : "T-30 before travel",
      statusLabel: received >= totalPaise ? "✓ Paid" : "Outstanding",
      statusTone: received >= totalPaise ? "ok" : "up",
      actionHref: dealId ? `/admin/crm/requests/${dealId}` : undefined,
      actionLabel: received < totalPaise ? "Send link" : undefined,
    });
  }

  if (tcsPaise > 0) {
    const docsStage =
      detail?.tripOperation?.status === "C3_DOCUMENTS" ||
      (detail?.tripOperation?.status &&
        ["C4_PRE_DEPARTURE", "C5_ON_TRIP", "C6_POST_TRIP", "C7_COMPLETE"].includes(
          detail.tripOperation.status,
        ));
    rows.push({
      id: "tcs",
      label: "TCS 5% · needs PAN",
      amountPaise: tcsPaise,
      dueLabel: balanceDueDate(detail)
        ? new Date(balanceDueDate(detail)!).toLocaleDateString("en-IN", { dateStyle: "medium" })
        : "With balance",
      statusLabel: docsStage ? "◷ PAN not verified" : "After documents",
      statusTone: "today",
      actionHref: undefined,
      actionLabel: undefined,
    });
  }

  return rows;
}

export function nextDueLabel(
  detail: DealDetail | null,
  installments: OpsInstallment[],
): { label: string; sublabel: string } {
  const pendingInst = installments.find((i) => i.status !== "paid" && !i.paidAt);
  if (pendingInst?.dueDate) {
    const due = new Date(pendingInst.dueDate);
    const days = Math.ceil((due.getTime() - Date.now()) / (86400 * 1000));
    return {
      label: due.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      sublabel: days >= 0 ? `${days} days · ops instalment` : "Overdue",
    };
  }
  const dueIso = balanceDueDate(detail);
  if (dueIso) {
    const due = new Date(dueIso);
    const days = Math.ceil((due.getTime() - Date.now()) / (86400 * 1000));
    return {
      label: due.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      sublabel: days >= 0 ? `${days} days · balance policy T-30` : "Overdue",
    };
  }
  return { label: "—", sublabel: "Set departure on deal" };
}
"use client";

import type { DealDetail, DealPayment, OpsInstallment } from "@/lib/adminCrmApi";
import {
  markOpsInstallmentPaid,
  verifyOpsInstallmentBankTransfer,
} from "@/lib/adminCrmApi";
import {
  buildJourneyPaymentSummary,
  buildPaymentSchedule,
  formatJourneyInr,
  isPaymentPaid,
  nextDueLabel,
  type JourneyScheduleRow,
} from "@/lib/crm/journeyPayments";
import Link from "next/link";
import { useMemo, useState } from "react";

function scheduleStatusClass(tone: JourneyScheduleRow["statusTone"]) {
  if (tone === "ok") return "crm-chip bg-[#e3f4f2] text-[var(--crm-success)]";
  if (tone === "today") return "crm-chip crm-chip--today";
  if (tone === "up") return "crm-chip bg-[var(--crm-mist)] text-[var(--crm-ink)]";
  return "crm-chip bg-[var(--crm-soft)] text-[var(--crm-ink-muted)]";
}

function attemptIcon(p: DealPayment) {
  if (isPaymentPaid(p)) return { glyph: "✓", className: "bg-[#e3f4f2] text-[var(--crm-success)]" };
  if (p.status === "PENDING") return { glyph: "↗", className: "bg-[var(--crm-soft)] text-[var(--crm-ink-muted)]" };
  return { glyph: "✕", className: "bg-[#fdecea] text-[var(--crm-danger)]" };
}

type Props = {
  detail: DealDetail | null;
  dealId: string | null;
  installments: OpsInstallment[];
  travellerName?: string;
  onOpenDocuments?: () => void;
  onReload?: () => void | Promise<void>;
};

export default function CrmJourneyPaymentsTab({
  detail,
  dealId,
  installments,
  travellerName,
  onOpenDocuments,
  onReload,
}: Props) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [utrByInst, setUtrByInst] = useState<Record<string, string>>({});
  const summary = buildJourneyPaymentSummary(detail);
  const schedule = buildPaymentSchedule(detail, installments);
  const nextDue = nextDueLabel(detail, installments);
  const awaiting = useMemo(
    () => installments.filter((i) => i.status === "awaiting_verification"),
    [installments],
  );
  const payments = [...(detail?.payments ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const contact = travellerName || detail?.deal?.contactName || "Traveller";
  const subtitle =
    summary.totalPaise > 0
      ? `${contact} · ${formatJourneyInr(summary.totalPaise)}${summary.tcsPaise ? ` + TCS ${formatJourneyInr(summary.tcsPaise)}` : ""} · AU9 T-45/30/14`
      : `${contact} · set trip value on deal or trip ops`;

  async function recordBankTransfer(inst: OpsInstallment) {
    setBusyId(inst.id);
    try {
      await markOpsInstallmentPaid(inst.id, "bank_transfer", utrByInst[inst.id] ?? "");
      await onReload?.();
    } finally {
      setBusyId(null);
    }
  }

  async function verifyTransfer(inst: OpsInstallment) {
    setBusyId(inst.id);
    try {
      await verifyOpsInstallmentBankTransfer(inst.id, utrByInst[inst.id] ?? inst.utrReference);
      await onReload?.();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="crm-muted m-0 max-w-2xl text-sm leading-relaxed">{subtitle}</p>
        {dealId && summary.outstanding > 0 ? (
          <Link href={`/admin/crm/requests/${dealId}`} className="crm-btn-primary text-sm no-underline">
            Send balance link · {formatJourneyInr(summary.outstanding)}
          </Link>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="crm-card flex flex-col gap-1 px-5 py-[18px]">
          <span className="crm-muted text-[13px] font-semibold">Received</span>
          <b className="font-display text-[28px] leading-8 text-[var(--crm-success)] tabular-nums">
            {summary.received > 0 ? formatJourneyInr(summary.received) : "—"}
          </b>
          <span className="crm-muted text-[13px]">
            {summary.received > 0 && summary.totalPaise > 0
              ? `${Math.round((summary.received / summary.totalPaise) * 100)}% · ${summary.paidCount || 1} payment`
              : "No payments recorded"}
          </span>
        </div>
        <div className="crm-card flex flex-col gap-1 px-5 py-[18px]">
          <span className="crm-muted text-[13px] font-semibold">Outstanding</span>
          <b className="font-display text-[28px] leading-8 tabular-nums">
            {summary.outstanding > 0 ? formatJourneyInr(summary.outstanding) : "—"}
          </b>
          <span className="crm-muted text-[13px]">
            {summary.tcsPaise ? `incl. TCS ${formatJourneyInr(summary.tcsPaise)}` : "Link deal commercial total"}
          </span>
        </div>
        <div className="crm-card flex flex-col gap-1 px-5 py-[18px]">
          <span className="crm-muted text-[13px] font-semibold">Next due</span>
          <b className="font-display text-[28px] leading-8">{nextDue.label}</b>
          <span className="crm-muted text-[13px]">{nextDue.sublabel}</span>
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-5">
          <section className="crm-card overflow-hidden" aria-labelledby="jpay-schedule">
            <div className="px-5 pb-1 pt-4">
              <h2 id="jpay-schedule" className="font-display m-0 text-lg font-bold">
                Schedule
              </h2>
            </div>
            {schedule.length === 0 ? (
              <p className="crm-muted px-5 pb-5 text-sm">No schedule yet · win the deal and record token on the linked request.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[var(--crm-line)] text-left text-[13px] font-semibold text-[var(--crm-ink-muted)]">
                      <th className="px-4 py-2.5">Instalment</th>
                      <th className="px-4 py-2.5">Amount</th>
                      <th className="px-4 py-2.5">Due</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {schedule.map((row) => (
                      <tr key={row.id} className="border-b border-[var(--crm-line)] last:border-0">
                        <td className="px-4 py-3 font-semibold">{row.label}</td>
                        <td className="px-4 py-3 tabular-nums">{formatJourneyInr(row.amountPaise)}</td>
                        <td className="px-4 py-3">{row.dueLabel}</td>
                        <td className="px-4 py-3">
                          <span className={`${scheduleStatusClass(row.statusTone)} h-[26px] min-h-0`}>
                            {row.statusLabel}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {row.actionHref && row.actionLabel ? (
                            <a href={row.actionHref} className="text-[13px] font-semibold text-[var(--crm-accent)]">
                              {row.actionLabel}
                            </a>
                          ) : row.id === "tcs" && onOpenDocuments ? (
                            <button
                              type="button"
                              className="text-[13px] font-semibold text-[var(--crm-accent)]"
                              onClick={onOpenDocuments}
                            >
                              Fix PAN
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="crm-card px-5 py-3" aria-labelledby="jpay-attempts">
            <h2 id="jpay-attempts" className="font-display m-0 py-2 text-lg font-bold">
              Payment attempts
            </h2>
            {payments.length === 0 ? (
              <p className="crm-muted pb-2 text-sm">No gateway links yet · create from deal commercial panel.</p>
            ) : (
              payments.map((pay) => {
                const icon = attemptIcon(pay);
                return (
                  <div
                    key={pay.id}
                    className="flex items-start gap-3 border-b border-[var(--crm-line)] py-3 text-sm last:border-0"
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-sm font-bold ${icon.className}`}
                      aria-hidden
                    >
                      {icon.glyph}
                    </span>
                    <div className="min-w-0 flex-1">
                      <b>
                        {formatJourneyInr(pay.amountPaise)} · {pay.status}
                      </b>
                      {pay.receiptNumber ? (
                        <span className="crm-muted text-[13px]"> · Receipt {pay.receiptNumber}</span>
                      ) : null}
                      <br />
                      <span className="crm-muted text-[13px]">
                        {new Date(pay.createdAt).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                        {pay.paidAt
                          ? ` · paid ${new Date(pay.paidAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`
                          : pay.paymentLinkUrl
                            ? " · link created"
                            : ""}
                      </span>
                    </div>
                    {pay.paymentLinkUrl && !isPaymentPaid(pay) ? (
                      <a
                        href={pay.paymentLinkUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 text-[13px] font-semibold text-[var(--crm-accent)]"
                      >
                        Open link
                      </a>
                    ) : null}
                  </div>
                );
              })
            )}
          </section>
        </div>

        <aside className="crm-card flex flex-col gap-3.5 p-5" aria-labelledby="jpay-record">
          <h2 id="jpay-record" className="font-display m-0 text-lg font-bold">
            Bank transfer
          </h2>
          <p className="crm-muted m-0 text-[13px] leading-relaxed">
            Record UTR, then a Team Lead verifies against the bank statement (SLA 4h). Receipt{" "}
            <span className="font-semibold">RC-####</span> issues automatically after verification.
          </p>

          {awaiting.length > 0 ? (
            <div className="flex flex-col gap-3 border-t border-[var(--crm-line)] pt-3">
              <b className="text-sm">Awaiting verification</b>
              {awaiting.map((inst) => (
                <div key={inst.id} id={`verify-${inst.id}`} className="rounded-xl bg-[var(--crm-surface)] p-3 text-sm">
                  <p className="m-0 font-semibold">
                    {formatJourneyInr(inst.amountPaise)}
                    {inst.utrReference ? (
                      <span className="crm-muted font-normal"> · UTR {inst.utrReference}</span>
                    ) : null}
                  </p>
                  <input
                    type="text"
                    placeholder="Confirm / edit UTR"
                    className="crm-input mt-2 w-full text-sm"
                    value={utrByInst[inst.id] ?? inst.utrReference ?? ""}
                    onChange={(e) => setUtrByInst((s) => ({ ...s, [inst.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    className="crm-btn-primary mt-2 w-full text-sm"
                    disabled={busyId === inst.id}
                    onClick={() => void verifyTransfer(inst)}
                  >
                    {busyId === inst.id ? "Verifying…" : "Verify & send receipt"}
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {installments.some((i) => i.status === "pending") ? (
            <div className="flex flex-col gap-2 border-t border-[var(--crm-line)] pt-3">
              <b className="text-sm">Record incoming transfer</b>
              {installments
                .filter((i) => i.status === "pending")
                .slice(0, 2)
                .map((inst) => (
                  <div key={inst.id} className="text-sm">
                    <span className="crm-muted">
                      {formatJourneyInr(inst.amountPaise)} due{" "}
                      {new Date(inst.dueDate).toLocaleDateString("en-IN", { dateStyle: "medium" })}
                    </span>
                    <input
                      type="text"
                      placeholder="UTR / reference"
                      className="crm-input mt-1 w-full text-sm"
                      value={utrByInst[inst.id] ?? ""}
                      onChange={(e) => setUtrByInst((s) => ({ ...s, [inst.id]: e.target.value }))}
                    />
                    <button
                      type="button"
                      className="crm-btn-secondary mt-1 w-full text-sm"
                      disabled={busyId === inst.id}
                      onClick={() => void recordBankTransfer(inst)}
                    >
                      Log bank transfer
                    </button>
                  </div>
                ))}
            </div>
          ) : null}

          {dealId ? (
            <Link href={`/admin/crm/requests/${dealId}`} className="crm-btn-secondary text-center text-sm no-underline">
              Gateway links on deal
            </Link>
          ) : (
            <p className="crm-muted text-sm">Link a deal to record payments.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
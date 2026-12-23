"use client";

import {
  acceptDealProposal,
  createDealPaymentLink,
  createDealProposal,
  markDealPaymentPaid,
  sendDealProposal,
  type DealDetail,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { useMemo, useState } from "react";

function formatInr(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

type Props = {
  detail: DealDetail;
  onUpdated: (detail: DealDetail) => void;
};

export default function DealCommercialPanel({ detail, onUpdated }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tokenInr, setTokenInr] = useState("");
  const [quotedInr, setQuotedInr] = useState("");
  const [proposalSummary, setProposalSummary] = useState("");

  const dealId = detail.deal.id;

  const tokenSummary = useMemo(() => {
    const paid = detail.payments.find((p) => p.status === "PAID");
    if (paid) {
      return { status: "paid" as const, amountPaise: paid.amountPaise, payment: paid };
    }
    const pending = detail.payments.find((p) => p.status === "PENDING");
    if (pending) {
      return { status: "pending" as const, amountPaise: pending.amountPaise, payment: pending };
    }
    return { status: "none" as const, amountPaise: 0, payment: null };
  }, [detail.payments]);

  async function run(fn: () => Promise<DealDetail>) {
    setBusy(true);
    setError("");
    try {
      onUpdated(await fn());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h3 className="text-lg font-semibold text-slate-900">Token collection</h3>
      <p className="mt-1 text-sm text-slate-500">
        Collect the booking token here (Razorpay link or mark paid). Ops fulfillment starts after
        token is received.
      </p>

      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}

      {detail.tripOperation ? (
        <p className="mt-3 text-sm">
          Trip ops:{" "}
          <Link
            href={`/admin/crm/operations/${detail.tripOperation.id}`}
            className="font-semibold text-sky-600 hover:underline"
          >
            TRIP-{String(detail.tripOperation.opNumber).padStart(4, "0")}
          </Link>
          {detail.tripOperation.tokenPaidPaise ? (
            <span className="text-slate-600">
              {" "}
              · synced token {formatInr(detail.tripOperation.tokenPaidPaise)}
            </span>
          ) : null}
        </p>
      ) : null}

      <div className="mt-4 rounded-lg border border-amber-100 bg-amber-50/60 p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-amber-900">Token status</p>
        {tokenSummary.status === "paid" ? (
          <p className="mt-2 text-sm font-semibold text-emerald-800">
            Received {formatInr(tokenSummary.amountPaise)}
            {tokenSummary.payment?.paidAt
              ? ` · ${new Date(tokenSummary.payment.paidAt).toLocaleString("en-IN")}`
              : ""}
          </p>
        ) : tokenSummary.status === "pending" ? (
          <p className="mt-2 text-sm font-semibold text-amber-900">
            Link sent · {formatInr(tokenSummary.amountPaise)} pending
          </p>
        ) : (
          <p className="mt-2 text-sm text-slate-600">No token link sent yet.</p>
        )}

        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="block">
            <span className="text-xs text-slate-600">Token amount (INR)</span>
            <input
              type="number"
              min={1}
              placeholder="e.g. 25000"
              value={tokenInr}
              onChange={(e) => setTokenInr(e.target.value)}
              className="mt-1 w-32 rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
          <button
            type="button"
            disabled={busy || !tokenInr || tokenSummary.status === "paid"}
            onClick={() =>
              void run(() =>
                createDealPaymentLink(dealId, {
                  amountInr: Number(tokenInr),
                }),
              )
            }
            className="rounded-lg bg-amber-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            Send token link
          </button>
        </div>
      </div>

      <details className="mt-5 group">
        <summary className="cursor-pointer text-sm font-semibold text-slate-800">
          Quote &amp; proposals (optional)
        </summary>
        <p className="mt-2 text-xs text-slate-500">
          Use a formal proposal for the full trip price; token links can also be sent without a
          proposal.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            type="number"
            min={1}
            placeholder="Quoted total (INR)"
            value={quotedInr}
            onChange={(e) => setQuotedInr(e.target.value)}
            className="w-36 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            placeholder="Summary (optional)"
            value={proposalSummary}
            onChange={(e) => setProposalSummary(e.target.value)}
            className="min-w-[200px] flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={busy || !quotedInr}
            onClick={() =>
              void run(() =>
                createDealProposal(dealId, {
                  amountInr: Number(quotedInr),
                  summary: proposalSummary.trim() || undefined,
                }),
              )
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            New proposal
          </button>
        </div>

        <ul className="mt-4 space-y-3">
          {detail.proposals.length === 0 ? (
            <li className="text-sm text-slate-500">No proposals yet.</li>
          ) : (
            detail.proposals.map((p) => (
              <li key={p.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">
                      v{p.version} · {formatInr(p.amountPaise)}
                    </p>
                    <p className="text-slate-600">{p.title}</p>
                    {p.summary ? <p className="mt-1 text-slate-500">{p.summary}</p> : null}
                    <p className="mt-1 text-xs uppercase text-slate-400">{p.status}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {p.status === "DRAFT" ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void run(async () => (await sendDealProposal(dealId, p.id)).detail)
                        }
                        className="rounded border border-slate-200 px-2 py-1 text-xs font-medium"
                      >
                        Mark sent
                      </button>
                    ) : null}
                    {p.status === "SENT" ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void run(() => acceptDealProposal(dealId, p.id))}
                        className="rounded border border-teal-200 bg-teal-50 px-2 py-1 text-xs font-medium text-teal-900"
                      >
                        Customer accepted
                      </button>
                    ) : null}
                    {p.status === "ACCEPTED" || p.status === "SENT" ? (
                      <button
                        type="button"
                        disabled={busy || !tokenInr}
                        onClick={() =>
                          void run(() =>
                            createDealPaymentLink(dealId, {
                              proposalId: p.id,
                              amountInr: Number(tokenInr),
                            }),
                          )
                        }
                        className="rounded border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-900"
                      >
                        Token link (proposal)
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))
          )}
        </ul>
      </details>

      {detail.payments.length > 0 ? (
        <div className="mt-6 border-t border-slate-100 pt-4">
          <h4 className="text-sm font-semibold text-slate-800">Token payment links</h4>
          <ul className="mt-2 space-y-2 text-sm">
            {detail.payments.map((pay) => (
              <li
                key={pay.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
              >
                <span>
                  {formatInr(pay.amountPaise)} · <span className="uppercase">{pay.status}</span>
                </span>
                <div className="flex gap-2">
                  {pay.paymentLinkUrl ? (
                    <a
                      href={pay.paymentLinkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sky-600 hover:underline"
                    >
                      Open link
                    </a>
                  ) : null}
                  {pay.status === "PENDING" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void run(() => markDealPaymentPaid(dealId, pay.id))}
                      className="text-xs font-medium text-emerald-700"
                    >
                      Mark token paid
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

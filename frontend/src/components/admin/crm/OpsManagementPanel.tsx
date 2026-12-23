"use client";

import {
  addOpsInstallment,
  completeOpsTask,
  fetchTripOperationDetail,
  markOpsInstallmentPaid,
  runTripOpsAction,
  type OpsPipelineContext,
} from "@/lib/adminCrmApi";
import {
  OPS_ACTION_LABELS,
  OPS_PAYMENT_METHOD_LABELS,
  OPS_PIPELINE_LABELS,
} from "@/lib/opsManagementWorkflow";
import Link from "next/link";
import { useState } from "react";

function formatInr(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

type Props = {
  tripOperationId: string;
  ops: OpsPipelineContext;
  onRefresh: (detail: Awaited<ReturnType<typeof fetchTripOperationDetail>>) => void;
};

export default function OpsManagementPanel({ tripOperationId, ops, onRefresh }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("payment_gateway");
  const [instDue, setInstDue] = useState("");
  const [instInr, setInstInr] = useState("");

  const tokenCollected = (ops.tokenPaidPaise ?? 0) > 0;
  const awaitingSalesToken =
    !tokenCollected &&
    (ops.opsPipelineStatus === "ITINERARY_ACCEPTED" ||
      ops.opsPipelineStatus === "TOKEN_COLLECTION");

  async function refresh() {
    const detail = await fetchTripOperationDetail(tripOperationId);
    onRefresh(detail);
  }

  async function runAction(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    setError("");
    try {
      const result = await runTripOpsAction(tripOperationId, action, extra);
      onRefresh(result.detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  const visibleActions = ops.allowedOpsActions.filter(
    (action) => action !== "start_token_collection" && action !== "record_token_paid",
  );

  return (
    <section className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-5">
      <h3 className="text-lg font-semibold text-slate-900">Ops management flow</h3>
      <p className="mt-1 text-sm text-slate-600">
        Booking acceptance, vouchers, and balance installments. Token is collected in Request
        management.
      </p>

      <p className="mt-3 text-sm font-medium text-indigo-900">
        Stage: {OPS_PIPELINE_LABELS[ops.opsPipelineStatus] ?? ops.opsPipelineStatus}
      </p>

      <div className="mt-3 rounded-lg border border-white bg-white/90 px-3 py-2 text-sm">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Token (sales)</p>
        {tokenCollected ? (
          <p className="mt-1 font-semibold text-emerald-800">
            Received {formatInr(ops.tokenPaidPaise)}
            {ops.totalSellingPaise > 0
              ? ` · Quoted total ${formatInr(ops.totalSellingPaise)}`
              : ""}
          </p>
        ) : awaitingSalesToken ? (
          <p className="mt-1 text-amber-900">
            Not received yet.{" "}
            {ops.dealId ? (
              <Link
                href={`/admin/crm/requests/${ops.dealId}`}
                className="font-semibold text-sky-600 hover:underline"
              >
                Collect token in Request management →
              </Link>
            ) : (
              "Collect token on the sales deal."
            )}
          </p>
        ) : (
          <p className="mt-1 text-slate-600">—</p>
        )}
      </div>

      {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {visibleActions.map((action) => (
          <button
            key={action}
            type="button"
            disabled={busy || action === "add_installment"}
            onClick={() => void runAction(action)}
            className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-900 hover:bg-indigo-50 disabled:opacity-50"
          >
            {OPS_ACTION_LABELS[action] ?? action}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-2 rounded-lg bg-white p-3 text-sm">
        <label className="block">
          <span className="text-xs text-slate-500">Installment due</span>
          <input
            type="date"
            value={instDue}
            onChange={(e) => setInstDue(e.target.value)}
            className="mt-1 rounded border border-slate-200 px-2 py-1"
          />
        </label>
        <label className="block">
          <span className="text-xs text-slate-500">Amount (INR)</span>
          <input
            type="number"
            value={instInr}
            onChange={(e) => setInstInr(e.target.value)}
            className="mt-1 w-24 rounded border border-slate-200 px-2 py-1"
          />
        </label>
        <select
          value={paymentMethod}
          onChange={(e) => setPaymentMethod(e.target.value)}
          className="rounded border border-slate-200 px-2 py-1 text-xs"
          aria-label="Payment method"
        >
          {Object.entries(OPS_PAYMENT_METHOD_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={busy || !instDue || !instInr}
          onClick={async () => {
            setBusy(true);
            try {
              await addOpsInstallment(tripOperationId, {
                dueDate: instDue,
                amountInr: Number(instInr),
              });
              await refresh();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Failed.");
            } finally {
              setBusy(false);
            }
          }}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium"
        >
          Add installment
        </button>
      </div>

      {ops.installments.length > 0 ? (
        <ul className="mt-3 space-y-1 text-sm">
          {ops.installments.map((inst) => (
            <li
              key={inst.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded bg-white px-2 py-1"
            >
              <span>
                Due {inst.dueDate} · {formatInr(inst.amountPaise)} · {inst.status}
              </span>
              {inst.status === "pending" ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await markOpsInstallmentPaid(inst.id, paymentMethod);
                      await refresh();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="text-xs font-medium text-emerald-700"
                >
                  Mark paid
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-5">
        <h4 className="text-sm font-semibold text-slate-800">Ops tasks</h4>
        <ul className="mt-2 space-y-2">
          {ops.tasks.length === 0 ? (
            <li className="text-sm text-slate-500">No open tasks.</li>
          ) : (
            ops.tasks.map((task) => (
              <li
                key={task.id}
                className={`rounded-lg border px-3 py-2 text-sm ${
                  task.status === "open"
                    ? "border-amber-200 bg-white"
                    : "border-slate-100 bg-slate-50 opacity-80"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{task.title}</p>
                    <p className="text-xs text-slate-500">
                      {task.status}
                      {task.dueAt ? ` · due ${formatWhen(task.dueAt)}` : ""}
                      {task.escalatedAt ? " · escalated" : ""}
                    </p>
                  </div>
                  {task.status === "open" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await completeOpsTask(task.id);
                          await refresh();
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="text-xs font-semibold text-sky-700"
                    >
                      Done
                    </button>
                  ) : null}
                </div>
              </li>
            ))
          )}
        </ul>
      </div>
    </section>
  );
}

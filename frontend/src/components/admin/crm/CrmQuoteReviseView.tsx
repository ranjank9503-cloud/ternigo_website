"use client";

import CrmQuoteWorkspaceNav from "@/components/admin/crm/CrmQuoteWorkspaceNav";
import {
  createDealProposalRevision,
  fetchDealDetail,
  type DealDetail,
} from "@/lib/adminCrmApi";
import { formatQuoteInr } from "@/lib/crm/quoteApproval";
import { DEAL_STATUS_LABELS } from "@/lib/dealWorkflow";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

function formatWhen(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(iso),
  );
}

function slaLabel(changeRequestAt: string | null | undefined) {
  if (!changeRequestAt) return null;
  const due = new Date(changeRequestAt).getTime() + 12 * 60 * 60 * 1000;
  const remainingMs = due - Date.now();
  if (remainingMs < 0) {
    return { text: "Past 12h SLA — prioritise revised send", urgent: true };
  }
  const hours = Math.ceil(remainingMs / (60 * 60 * 1000));
  return { text: `Respond within ~${hours}h (12h SLA)`, urgent: hours <= 3 };
}

export default function CrmQuoteReviseView({ dealId }: { dealId: string }) {
  const [detail, setDetail] = useState<DealDetail | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      setDetail(await fetchDealDetail(dealId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load.");
    }
  }, [dealId]);

  useEffect(() => {
    void load();
  }, [load]);

  const sentWithFeedback = useMemo(() => {
    const rows = detail?.proposals ?? [];
    return (
      rows
        .filter((p) => p.status === "SENT" && (p.changeRequestAt || p.changeRequestNote))
        .sort((a, b) => b.version - a.version)[0] ?? null
    );
  }, [detail]);

  const latestSent = useMemo(() => {
    const rows = detail?.proposals ?? [];
    return rows.filter((p) => p.status === "SENT").sort((a, b) => b.version - a.version)[0] ?? null;
  }, [detail]);

  const source = sentWithFeedback ?? latestSent;
  const draft = useMemo(
    () => detail?.proposals.find((p) => p.status === "DRAFT") ?? null,
    [detail],
  );

  const sla = slaLabel(source?.changeRequestAt);

  async function onStartRevision() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await createDealProposalRevision(dealId);
      setDetail(result.detail);
      if (result.detailNote === "existing_draft") {
        setMessage("A draft revision already exists — continue in the builder.");
      } else {
        setMessage(
          `Draft ${result.proposal.quoteNumber ?? `v${result.proposal.version}`} created from sent quote.`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start revision.");
    } finally {
      setBusy(false);
    }
  }

  if (!detail) {
    return <p className="crm-muted text-sm">{error || "Loading…"}</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display m-0 text-[28px] font-bold">Revise quote</h1>
        <p className="crm-muted m-0 mt-1 text-sm">
          {detail.deal.destinationLabel} · {DEAL_STATUS_LABELS[detail.deal.status] ?? detail.deal.status}
        </p>
      </div>

      <CrmQuoteWorkspaceNav dealId={dealId} highlightRevise />

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {message ? <p className="text-sm text-[var(--crm-success)]">{message}</p> : null}

      {!source ? (
        <section className="crm-card p-6">
          <p className="crm-muted m-0 text-sm">
            No sent quote yet. Use <strong>Review &amp; send</strong> after the builder, then traveller
            feedback will appear here.
          </p>
        </section>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section className="crm-card p-6">
            <h2 className="font-display m-0 text-lg font-bold">Traveller feedback</h2>
            {source.changeRequestNote ? (
              <blockquote className="mt-4 border-l-4 border-[var(--crm-accent)] pl-4 text-[15px] leading-relaxed text-[var(--crm-ink)]">
                {source.changeRequestNote}
              </blockquote>
            ) : (
              <p className="crm-muted mt-3 text-sm">
                No written change request on file — you can still create a new version from the last
                sent quote.
              </p>
            )}
            <p className="crm-muted mt-3 text-xs">
              Received {formatWhen(source.changeRequestAt)} · on{" "}
              {source.quoteNumber ?? `version ${source.version}`} (
              {formatQuoteInr(source.amountPaise)})
            </p>
          </section>

          <aside className="flex flex-col gap-4">
            {sla ? (
              <section
                className={`crm-card p-4 ${sla.urgent ? "border-[var(--crm-danger)] bg-[#fdecea]" : ""}`}
              >
                <p
                  className={`m-0 text-sm font-semibold ${sla.urgent ? "text-[var(--crm-danger)]" : "text-[var(--crm-ink)]"}`}
                >
                  {sla.text}
                </p>
              </section>
            ) : null}
            <section className="crm-card p-5">
              <h3 className="m-0 text-sm font-bold">Next steps</h3>
              <ol className="crm-muted mt-3 list-decimal space-y-2 pl-4 text-[13px] leading-relaxed">
                <li>Create draft v{source.version + 1} (copies commercial terms).</li>
                <li>Adjust itinerary options in the builder if needed.</li>
                <li>Review &amp; send — prior sent version is superseded automatically.</li>
              </ol>
              {draft ? (
                <div className="mt-4 flex flex-col gap-2">
                  <p className="m-0 text-sm font-semibold text-[var(--crm-ink)]">
                    Draft {draft.quoteNumber ?? `v${draft.version}`} in progress
                  </p>
                  <Link
                    href={`/admin/crm/quotes/${dealId}/build`}
                    className="crm-btn-primary text-center no-underline"
                  >
                    Open builder
                  </Link>
                  <Link
                    href={`/admin/crm/quotes/${dealId}/send`}
                    className="text-center text-sm font-semibold text-[var(--crm-accent)]"
                  >
                    Review &amp; send →
                  </Link>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onStartRevision()}
                  className="crm-btn-primary mt-4 w-full"
                >
                  {busy ? "Creating…" : `Start revision v${source.version + 1}`}
                </button>
              )}
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
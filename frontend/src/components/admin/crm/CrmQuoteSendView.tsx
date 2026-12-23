"use client";

import CrmQuoteApprovalCheck from "@/components/admin/crm/CrmQuoteApprovalCheck";
import CrmQuoteWorkspaceNav from "@/components/admin/crm/CrmQuoteWorkspaceNav";
import {
  fetchDealDetail,
  fetchTravellerForDeal,
  sendDealProposal,
  type CrmTravellerRecord,
  type DealDetail,
} from "@/lib/adminCrmApi";
import { formatQuoteInr, quoteApprovalState } from "@/lib/crm/quoteApproval";
import { DEAL_STATUS_LABELS } from "@/lib/dealWorkflow";
import { absoluteSiteUrl } from "@/lib/siteUrl";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

export default function CrmQuoteSendView({ dealId }: { dealId: string }) {
  const [detail, setDetail] = useState<DealDetail | null>(null);
  const [traveller, setTraveller] = useState<CrmTravellerRecord | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [wa, setWa] = useState(true);
  const [email, setEmail] = useState(true);
  const [publicLink, setPublicLink] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const d = await fetchDealDetail(dealId);
      setDetail(d);
      const t = await fetchTravellerForDeal(dealId).catch(() => null);
      setTraveller(t);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load.");
    }
  }, [dealId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const p = detail?.proposals.find((x) => x.status === "SENT" && x.publicToken);
    if (p?.publicToken) {
      setPublicLink(absoluteSiteUrl(`/q/${p.publicToken}`));
    }
  }, [detail]);

  const draft = useMemo(
    () => detail?.proposals.find((p) => p.status === "DRAFT") ?? detail?.proposals[0] ?? null,
    [detail],
  );
  const sentQuote = useMemo(
    () => detail?.proposals.find((p) => p.status === "SENT") ?? null,
    [detail],
  );
  const approval = quoteApprovalState(draft);
  const contact = traveller?.name ?? detail?.deal.contactName ?? "Traveller";

  async function onSend() {
    if (!draft) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await sendDealProposal(dealId, draft.id);
      setDetail(result.detail);
      const link =
        result.publicUrl ??
        (result.publicToken ? absoluteSiteUrl(`/q/${result.publicToken}`) : "");
      if (link) setPublicLink(link);
      setMessage(`Quote v${draft.version} sent — version frozen.${link ? " Traveller link ready below." : ""}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Send failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!detail) {
    return <p className="crm-muted text-sm">{error || "Loading…"}</p>;
  }

  const options = detail.itineraryOptions?.filter((o) => o.status !== "ARCHIVED") ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display m-0 text-[28px] font-bold">Review &amp; send</h1>
        <p className="crm-muted m-0 mt-1 text-sm">
          {detail.deal.destinationLabel} · {DEAL_STATUS_LABELS[detail.deal.status] ?? detail.deal.status}
          {draft?.quoteNumber ? ` · ${draft.quoteNumber}` : ""}
        </p>
      </div>

      <CrmQuoteWorkspaceNav dealId={dealId} />

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {message ? <p className="text-sm text-[var(--crm-success)]">{message}</p> : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
        <section className="crm-card overflow-hidden" aria-labelledby="preview">
          <div className="flex items-center justify-between border-b border-[var(--crm-line)] bg-[var(--crm-surface)] px-5 py-3.5">
            <h2 id="preview" className="font-display m-0 text-base font-bold">
              What {contact.split(" ")[0]} will see
            </h2>
            {publicLink ? (
              <a href={publicLink} target="_blank" rel="noreferrer" className="text-[13px] font-semibold text-[var(--crm-accent)]">
                Open Q3 preview
              </a>
            ) : (
              <span className="crm-muted text-[13px]">Q3 link appears after send</span>
            )}
          </div>
          <div className="flex flex-col gap-4 p-6">
            <h3 className="font-display m-0 text-2xl font-bold">
              Your {detail.deal.destinationLabel} journey, {contact.split(" ")[0]}
            </h3>
            <p className="crm-muted m-0 text-sm">
              {options.length > 1
                ? `${options.length} itinerary options to compare below.`
                : "Day-by-day plan and inclusions follow on the traveller quote page."}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {options.length > 0 ? (
                options.slice(0, 3).map((opt) => (
                  <div
                    key={opt.id}
                    className="flex flex-col gap-1 rounded-2xl border border-[var(--crm-line)] p-4"
                  >
                    <span className="crm-chip bg-[var(--crm-mist)] text-[var(--crm-ink)] h-[26px] w-fit min-h-0">
                      {opt.label || opt.packageLabel}
                    </span>
                    <b className="text-xl tabular-nums">
                      {draft ? formatQuoteInr(draft.amountPaise) : "—"}
                    </b>
                    <span className="crm-muted text-sm">{opt.packageLabel}</span>
                  </div>
                ))
              ) : (
                <p className="crm-muted text-sm">Add itinerary options in the builder tab.</p>
              )}
            </div>
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          <section className="crm-card flex flex-col gap-3 p-5">
            <h2 className="font-display m-0 text-lg font-bold">Send to {contact.split(" ")[0]}</h2>
            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-2 text-sm font-semibold">Channels</legend>
              <label className="mb-2 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={wa} onChange={(e) => setWa(e.target.checked)} />
                WhatsApp · preferred
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} />
                Email
              </label>
            </fieldset>
            <div className="rounded-xl border border-[var(--crm-line-strong)] p-3 text-sm leading-relaxed">
              Hi {contact.split(" ")[0]}, your {detail.deal.destinationLabel} quote is ready
              {draft ? ` (${draft.quoteNumber ?? `v${draft.version}`})` : ""}. Review options and tell
              me what you&apos;d change — Meera, Ternigo Trips
            </div>
            <div className="crm-notice crm-notice--info text-[13px]">
              After send: version locks, status moves to Quote sent, automations log C-series runs.
            </div>
            {!draft ? (
              <p className="crm-muted m-0 text-sm">
                Create a draft proposal from the{" "}
                <Link href={`/admin/crm/quotes/${dealId}/build`} className="font-semibold text-[var(--crm-accent)]">
                  builder
                </Link>
                .
              </p>
            ) : approval.pending || approval.rejected || !approval.passed ? (
              <Link href="/admin/crm/approvals" className="crm-btn-secondary text-center text-sm no-underline">
                Send for approval
              </Link>
            ) : (
              <button type="button" className="crm-btn-primary" disabled={busy} onClick={() => void onSend()}>
                {busy ? "Sending…" : `Send v${draft.version} to ${contact.split(" ")[0]}`}
              </button>
            )}
          </section>
          {publicLink ? (
            <section className="crm-card flex flex-col gap-2 p-5">
              <h2 className="font-display m-0 text-base font-bold">Traveller link (Q3)</h2>
              <p className="crm-muted m-0 text-sm">
                Paste in WhatsApp or email
                {sentQuote?.viewCount ? ` · opened ${sentQuote.viewCount}×` : ""}
                {sentQuote?.expiresAt
                  ? ` · expires ${new Date(sentQuote.expiresAt).toLocaleDateString("en-IN")}`
                  : ""}
              </p>
              <input
                readOnly
                className="crm-input font-mono text-xs"
                value={publicLink}
                onFocus={(e) => e.target.select()}
              />
              <button
                type="button"
                className="crm-btn-secondary text-sm"
                onClick={() => {
                  void navigator.clipboard.writeText(publicLink);
                  setMessage("Traveller link copied.");
                }}
              >
                Copy link
              </button>
            </section>
          ) : null}
          <CrmQuoteApprovalCheck proposal={draft} />
        </aside>
      </div>
    </div>
  );
}
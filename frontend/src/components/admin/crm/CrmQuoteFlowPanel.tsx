"use client";

import { fetchDealDetail, fetchJourneyByDealId, type DealDetail } from "@/lib/adminCrmApi";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type StepState = "done" | "current" | "upcoming";

type FlowStep = {
  id: string;
  title: string;
  detail: string;
  href: string;
  state: StepState;
};

function stepState(index: number, currentIndex: number): StepState {
  if (index < currentIndex) return "done";
  if (index === currentIndex) return "current";
  return "upcoming";
}

function currentStepIndex(status: string) {
  switch (status) {
    case "QUOTE_IN_PROGRESS":
      return 1;
    case "PROPOSAL_SENT":
      return 2;
    case "REVISION_REQUESTED":
      return 3;
    case "PAYMENT_PENDING":
      return 4;
    case "CLOSED_WON":
      return 5;
    default:
      return 0;
  }
}

function buildSteps(detail: DealDetail, travellerId: string | null): FlowStep[] {
  const deal = detail.deal;
  const dealId = deal.id;
  const cur = currentStepIndex(deal.status);
  const base = (idx: number) => stepState(idx, cur);

  return [
    {
      id: "qualify",
      title: "Qualify lead",
      detail: "Six fields + score before heavy quoting",
      href: travellerId ? `/admin/crm/leads/${travellerId}` : `/admin/crm/requests/${dealId}`,
      state: base(0),
    },
    {
      id: "build",
      title: "Build quote",
      detail: "Itinerary options, margin check",
      href: `/admin/crm/quotes/${dealId}/build`,
      state: base(1),
    },
    {
      id: "send",
      title: "Send to traveller",
      detail: "Public link + expiry",
      href: `/admin/crm/quotes/${dealId}/send`,
      state: base(2),
    },
    {
      id: "compare",
      title: "Versions & compare",
      detail: "Side-by-side options",
      href: `/admin/crm/quotes/${dealId}/compare`,
      state: base(2),
    },
    {
      id: "revise",
      title: "Revise (if requested)",
      detail: "Change requests from portal",
      href: `/admin/crm/quotes/${dealId}/revise`,
      state: base(3),
    },
    {
      id: "pay",
      title: "Payment & booking",
      detail: "Token + installments",
      href: `/admin/crm/requests/${dealId}`,
      state: base(4),
    },
  ];
}

export default function CrmQuoteFlowPanel({ dealId }: { dealId: string }) {
  const [detail, setDetail] = useState<DealDetail | null>(null);
  const [travellerId, setTravellerId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchDealDetail(dealId), fetchJourneyByDealId(dealId)])
      .then(([d, journey]) => {
        setDetail(d);
        setTravellerId(journey?.travellerId ?? null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load deal."))
      .finally(() => setLoading(false));
  }, [dealId]);

  const steps = useMemo(() => (detail ? buildSteps(detail, travellerId) : []), [detail, travellerId]);

  if (loading) return <p className="crm-muted text-sm">Loading quote flow…</p>;
  if (error) return <p className="text-sm text-[var(--crm-danger)]">{error}</p>;
  if (!detail) return null;

  const deal = detail.deal;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/admin/crm/quotes" className="text-sm font-semibold text-[var(--crm-accent)]">
            ← Quotes
          </Link>
          <h1 className="font-display m-0 mt-2 text-2xl font-bold">
            Quote flow · {deal.contactName} · #{deal.dealNumber}
          </h1>
          <p className="crm-muted m-0 mt-1 text-sm">
            {deal.destinationLabel || "Destination TBD"} · {deal.status.replace(/_/g, " ")}
          </p>
        </div>
        <Link href={`/admin/crm/quotes/${dealId}/build`} className="crm-btn-primary text-sm no-underline">
          Open builder
        </Link>
      </header>

      <section className="crm-card overflow-hidden p-0" aria-label="Quote flow lanes">
        <div className="flex flex-col gap-0 lg:flex-row">
          <h2 className="m-0 shrink-0 bg-[var(--crm-soft)] px-5 py-4 text-base font-bold lg:w-44">
            Q0 · End to end
          </h2>
          <div className="flex flex-1 flex-wrap items-stretch gap-3 p-5">
            {steps.map((step, i) => (
              <FlowNode key={step.id} step={step} showArrow={i < steps.length - 1} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function FlowNode({ step, showArrow }: { step: FlowStep; showArrow: boolean }) {
  const border =
    step.state === "current"
      ? "border-[var(--crm-ink)] shadow-[inset_0_0_0_1px_var(--crm-ink)]"
      : step.state === "done"
        ? "border-[var(--crm-success)]"
        : "border-dashed border-[var(--crm-line-strong)]";
  return (
    <>
      <Link
        href={step.href}
        className={`flex min-w-[160px] max-w-[190px] flex-1 flex-col gap-1 rounded-[14px] border-[1.5px] bg-white px-3.5 py-3 text-sm no-underline transition hover:bg-[var(--crm-soft)] ${border}`}
      >
        <b className="text-[var(--crm-ink)]">{step.title}</b>
        <span className="crm-muted text-[13px] leading-snug">{step.detail}</span>
        <StepChip state={step.state} />
      </Link>
      {showArrow ? <span className="hidden self-center text-lg font-bold text-[var(--crm-line-strong)] lg:inline">→</span> : null}
    </>
  );
}

function StepChip({ state }: { state: StepState }) {
  const label = state === "done" ? "Done" : state === "current" ? "You are here" : "Next";
  const cls =
    state === "done"
      ? "bg-[#e3f4f2] text-[var(--crm-success)]"
      : state === "current"
        ? "bg-[var(--crm-ink)] text-white"
        : "bg-[var(--crm-soft)] text-[var(--crm-ink-muted)]";
  return <span className={`crm-chip mt-1 h-6 min-h-0 self-start px-2 text-xs ${cls}`}>{label}</span>;
}
"use client";

import CrmJourneyActivityTab from "@/components/admin/crm/CrmJourneyActivityTab";
import CrmJourneyChangesTab from "@/components/admin/crm/CrmJourneyChangesTab";
import CrmJourneyDocumentsTab from "@/components/admin/crm/CrmJourneyDocumentsTab";
import CrmJourneyPartnersTab from "@/components/admin/crm/CrmJourneyPartnersTab";
import CrmJourneyPaymentsTab from "@/components/admin/crm/CrmJourneyPaymentsTab";
import CrmJourneyQuoteTab from "@/components/admin/crm/CrmJourneyQuoteTab";
import {
  fetchDealDetail,
  fetchJourneyById,
  fetchJourneyGates,
  fetchTravellerById,
  fetchTravellerTasks,
  fetchTripOperationDetail,
  type CrmJourneyRecord,
  type JourneyGatesPayload,
  type CrmTaskRecord,
  type CrmTravellerRecord,
  type DealDetail,
  type OpsInstallment,
} from "@/lib/adminCrmApi";
import { countOpenJourneyDocuments, buildJourneyDocumentSections } from "@/lib/crm/journeyDocuments";
import {
  bookingStatusChip,
  daysUntilDeparture,
} from "@/lib/crm/bookingsLabels";
import {
  buildJourneyChecklist,
  buildJourneyProgressSegments,
  checklistIconClass,
  checklistIconGlyph,
  progressSegmentBarClass,
} from "@/lib/crm/journeyChecklist";
import { CrmDetailSkeleton, CrmLoadingState } from "@/components/admin/crm/fm0/CrmLoading";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type JourneyTab =
  | "overview"
  | "quote"
  | "payments"
  | "documents"
  | "partners"
  | "changes"
  | "activity";

const TABS: { id: JourneyTab; label: string; badge?: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "quote", label: "Quote" },
  { id: "payments", label: "Payments" },
  { id: "documents", label: "Documents" },
  { id: "partners", label: "Partners & vouchers" },
  { id: "changes", label: "Changes" },
  { id: "activity", label: "Activity" },
];

function formatWhen(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", { dateStyle: "medium" });
}

function formatInr(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

export default function CrmJourneyHub({ journeyId }: { journeyId: string }) {
  const [journey, setJourney] = useState<CrmJourneyRecord | null>(null);
  const [traveller, setTraveller] = useState<CrmTravellerRecord | null>(null);
  const [detail, setDetail] = useState<DealDetail | null>(null);
  const [tasks, setTasks] = useState<CrmTaskRecord[]>([]);
  const [installments, setInstallments] = useState<OpsInstallment[]>([]);
  const [tab, setTab] = useState<JourneyTab>("overview");
  const [gates, setGates] = useState<JourneyGatesPayload["gates"] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!journeyId) return;
    setLoading(true);
    setError("");
    try {
      const j = await fetchJourneyById(journeyId);
      setJourney(j);
      const [t, dealMaybe, taskList, gatePayload] = await Promise.all([
        fetchTravellerById(j.travellerId),
        j.legacyDealId ? fetchDealDetail(j.legacyDealId).catch(() => null) : Promise.resolve(null),
        fetchTravellerTasks(j.travellerId),
        fetchJourneyGates(journeyId).catch(() => null),
      ]);
      setGates(gatePayload?.gates ?? null);
      setTraveller(t);
      setDetail(dealMaybe);
      setTasks(taskList.filter((x) => x.status !== "done" && x.status !== "cancelled").slice(0, 6));
      const opsId = dealMaybe?.tripOperation?.id;
      if (opsId) {
        const opsDetail = await fetchTripOperationDetail(opsId).catch(() => null);
        setInstallments(opsDetail?.ops.installments ?? []);
      } else {
        setInstallments([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load journey.");
    } finally {
      setLoading(false);
    }
  }, [journeyId]);

  useEffect(() => {
    load();
  }, [load]);

  const segments = useMemo(
    () => (journey ? buildJourneyProgressSegments(detail, journey) : []),
    [detail, journey],
  );
  const checklist = useMemo(
    () => (journey ? buildJourneyChecklist(detail, journey) : []),
    [detail, journey],
  );

  const docWarningCount = useMemo(() => {
    if (!journey) return 0;
    const sections = buildJourneyDocumentSections(detail, traveller);
    return countOpenJourneyDocuments(sections);
  }, [detail, traveller, journey]);

  const money = useMemo(() => {
    const deal = detail?.deal;
    const op = detail?.tripOperation;
    const totalPaise = op?.totalSellingPaise ?? 0;
    const paidPaise = op?.tokenPaidPaise ?? 0;
    const receivedFromPayments = (detail?.payments ?? [])
      .filter((p) => p.status === "PAID" || p.paidAt)
      .reduce((s, p) => s + p.amountPaise, 0);
    const received = paidPaise || receivedFromPayments;
    const outstanding = totalPaise > 0 ? Math.max(0, totalPaise - received) : 0;
    return { totalPaise, received, outstanding, deal };
  }, [detail]);

  const tDays = daysUntilDeparture(journey?.departureDate ?? detail?.deal?.departureDate ?? null);
  const chip = detail?.tripOperation
    ? bookingStatusChip(detail.tripOperation.status)
    : { label: journey?.journeyStatus ?? "Planning", className: "bg-[var(--crm-soft)] text-[var(--crm-ink)]" };

  if (loading && !journey) {
    return (
      <div className="flex flex-col gap-4">
        <CrmLoadingState message="Loading journey…" className="py-6" />
        <CrmDetailSkeleton />
      </div>
    );
  }

  if (error && !journey) {
    return <p className="text-sm text-[var(--crm-danger)]">{error}</p>;
  }

  if (!journey) {
    return <p className="crm-muted text-sm">Journey not found.</p>;
  }

  const title = journey.destinationLabel || detail?.deal?.destinationLabel || journey.journeyNumber;
  const dateRange =
    journey.departureDate && journey.returnDate
      ? `${journey.departureDate} – ${journey.returnDate}`
      : journey.departureDate ?? detail?.deal?.departureDate ?? "";
  const dealId = journey.legacyDealId;

  return (
    <div className="flex flex-col gap-5">
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={`/admin/crm/leads/${journey.travellerId}`}
              className="text-sm font-semibold text-[var(--crm-accent)] hover:underline"
            >
              ← {traveller?.name || traveller?.phoneE164 || "Traveller"}
              {traveller ? ` · ${traveller.stage ?? "lead"}` : ""}
            </Link>
            <Link
              href={`/admin/crm/journeys/${journeyId}/map`}
              className="text-sm font-semibold text-[var(--crm-ink-muted)] hover:text-[var(--crm-accent)]"
            >
              Lifecycle map (L0)
            </Link>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="font-display m-0 text-[28px] font-bold leading-9">
              {title} · {journey.journeyNumber}
            </h1>
            <span className={`crm-chip h-[26px] min-h-0 ${chip.className}`}>{chip.label}</span>
          </div>
          <p className="crm-muted m-0 mt-1 text-sm">
            {dateRange}
            {detail?.deal?.contactName ? ` · ${detail.deal.contactName}` : ""}
            {detail?.deal?.assignedTo ? ` · owner ${detail.deal.assignedTo}` : ""}
            {dealId ? ` · deal #${detail?.deal?.dealNumber}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {tDays != null && tDays >= 0 ? <DepartureCountdown days={tDays} /> : null}
          <button
            type="button"
            className="crm-btn-primary"
            onClick={() => setTab("documents")}
          >
            Chase missing documents
          </button>
        </div>
      </div>

      <section className="crm-card px-6 py-5" aria-label="Journey progress">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {segments.map((seg) => (
            <div key={seg.id} className="flex min-w-[120px] flex-1 flex-col gap-2 text-[13px]">
              <span className={`block h-1.5 rounded-full ${progressSegmentBarClass(seg.tone)}`} />
              <b className="font-semibold text-[var(--crm-ink)]">{seg.label}</b>
              <span className="crm-muted">{seg.sublabel || "—"}</span>
            </div>
          ))}
        </div>
      </section>

      <nav
        aria-label="Journey sections"
        className="flex gap-1 overflow-x-auto border-b border-[var(--crm-line)]"
      >
        {TABS.map((t) => {
          const selected = tab === t.id;
          const badge =
            t.id === "documents" && docWarningCount > 0 ? String(docWarningCount) : t.badge;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={selected ? "page" : undefined}
              className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-t-xl border border-b-0 px-4 text-sm font-semibold ${
                selected
                  ? "border-[var(--crm-line)] bg-white text-[var(--crm-ink)] shadow-[inset_0_3px_0_var(--crm-ink)]"
                  : "border-transparent bg-[var(--crm-surface)] text-[var(--crm-ink-muted)] hover:text-[var(--crm-ink)]"
              }`}
            >
              {t.label}
              {badge ? (
                <span className="crm-chip crm-chip--today h-5 min-h-0 px-2 text-xs">{badge}</span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {tab === "overview" ? (
        <OverviewGrid
          journeyId={journeyId}
          checklist={checklist}
          tasks={tasks}
          dealId={dealId}
          opsId={detail?.tripOperation?.id}
          money={money}
          gatesReady={gates?.ready}
          gateBlockers={gates?.blockers ?? []}
        />
      ) : tab === "payments" ? (
        <CrmJourneyPaymentsTab
          detail={detail}
          dealId={dealId}
          installments={installments}
          travellerName={traveller?.name ?? undefined}
          onOpenDocuments={() => setTab("documents")}
          onReload={load}
        />
      ) : tab === "documents" ? (
        <CrmJourneyDocumentsTab
          detail={detail}
          traveller={traveller}
          opsId={detail?.tripOperation?.id}
          dealId={dealId}
          journeyId={journeyId}
          onRequestMissing={() => {
            if (detail?.tripOperation?.id) {
              window.location.href = `/admin/crm/operations/${detail.tripOperation.id}`;
            } else if (dealId) {
              window.location.href = `/admin/crm/requests/${dealId}`;
            }
          }}
        />
      ) : tab === "quote" ? (
        <CrmJourneyQuoteTab dealId={dealId} detail={detail} />
      ) : tab === "partners" ? (
        <CrmJourneyPartnersTab
          detail={detail}
          journey={journey}
          opsId={detail?.tripOperation?.id}
          onReload={load}
        />
      ) : tab === "activity" ? (
        <CrmJourneyActivityTab journeyId={journeyId} travellerId={journey.travellerId} />
      ) : tab === "changes" ? (
        <CrmJourneyChangesTab journeyId={journeyId} dealId={dealId} />
      ) : (
        <JourneyTabPanel
          tab={tab}
          dealId={dealId}
          opsId={detail?.tripOperation?.id}
          travellerId={journey.travellerId}
        />
      )}
    </div>
  );
}

function OverviewGrid({
  journeyId,
  checklist,
  tasks,
  dealId,
  opsId,
  money,
  gatesReady,
  gateBlockers,
}: {
  journeyId: string;
  checklist: ReturnType<typeof buildJourneyChecklist>;
  tasks: CrmTaskRecord[];
  dealId: string | null;
  opsId?: string;
  money: { totalPaise: number; received: number; outstanding: number };
  gatesReady?: boolean;
  gateBlockers: { title: string; detail: string }[];
}) {
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="crm-card px-6 py-4" aria-labelledby="rtt-title">
        <div className="flex flex-wrap items-center justify-between gap-2 py-3">
          <h2 id="rtt-title" className="font-display m-0 text-lg font-bold">
            Ready-to-travel checklist
          </h2>
          {gatesReady === true ? (
            <span className="crm-chip bg-[#e3f4f2] text-[var(--crm-success)]">Gate open</span>
          ) : gatesReady === false ? (
            <span className="crm-chip crm-chip--overdue">
              {gateBlockers.length} blocker{gateBlockers.length === 1 ? "" : "s"}
            </span>
          ) : (
            <span className="crm-muted text-[13px]">Vouchers unlock when every line is green</span>
          )}
        </div>
        {gateBlockers.length > 0 ? (
          <ul className="crm-muted m-0 mb-2 list-disc pl-5 text-[13px]">
            {gateBlockers.slice(0, 4).map((b) => (
              <li key={b.title}>
                {b.title}: {b.detail}
              </li>
            ))}
          </ul>
        ) : null}
        {checklist.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-3 border-b border-[var(--crm-line)] py-3 text-sm last:border-0"
          >
            <span
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-sm font-bold ${checklistIconClass(item.state)}`}
              aria-hidden
            >
              {checklistIconGlyph(item.state)}
            </span>
            <div className="min-w-0 flex-1">
              <b className="block">{item.title}</b>
              <span className="crm-muted text-[13px]">{item.detail}</span>
            </div>
            {item.href && item.actionLabel ? (
              <Link href={item.href} className="shrink-0 text-[13px] font-semibold text-[var(--crm-accent)]">
                {item.actionLabel}
              </Link>
            ) : (
              <span className="crm-muted shrink-0 text-[13px]">
                {item.state === "locked" ? "Waiting" : ""}
              </span>
            )}
          </div>
        ))}
      </section>

      <aside className="flex flex-col gap-4">
        <section className="crm-card px-5 py-4">
          <h2 className="font-display m-0 text-base font-bold">Next actions</h2>
          {tasks.length === 0 ? (
            <p className="crm-muted mt-2 text-sm">No open tasks · add one from Tasks or traveller profile.</p>
          ) : (
            <ul className="mt-3 space-y-0">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center gap-3 border-b border-[var(--crm-line)] py-3 text-sm last:border-0"
                >
                  <span className="crm-chip crm-chip--today h-[26px] min-h-0 shrink-0 text-xs">
                    {task.dueAt ? formatWhen(task.dueAt) : "Open"}
                  </span>
                  <span className="min-w-0 flex-1">{task.title || task.taskType || "Task"}</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/admin/crm/tasks" className="mt-3 inline-block text-sm font-semibold text-[var(--crm-accent)]">
            + Add task
          </Link>
        </section>

        <section className="crm-card px-5 py-4 text-sm" aria-labelledby="portal-title">
          <h2 id="portal-title" className="font-display m-0 text-base font-bold">
            Traveller trip portal
          </h2>
          <p className="crm-muted mt-2 m-0">
            Travellers pay, upload documents, and download vouchers from their portal (L5 ships with journey
            gates).
          </p>
          {dealId ? (
            <div className="mt-2 flex flex-col gap-1">
              <a
                href={`/trips/portal/${dealId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[var(--crm-accent)]"
              >
                Open traveller portal (L5) ↗
              </a>
              <Link href={`/admin/crm/requests/${dealId}`} className="font-semibold text-[var(--crm-accent)]">
                Preview via deal →
              </Link>
            </div>
          ) : null}
        </section>

        <section className="crm-card px-5 py-4 text-sm">
          <h2 className="font-display m-0 text-base font-bold">After travel</h2>
          <div className="mt-2 flex flex-col gap-1">
            <Link
              href={`/admin/crm/journeys/${journeyId}/post-trip`}
              className="font-semibold text-[var(--crm-accent)]"
            >
              L7 · Feedback & close →
            </Link>
            <Link
              href={`/admin/crm/journeys/${journeyId}/changes`}
              className="font-semibold text-[var(--crm-accent)]"
            >
              L8 · Changes workspace →
            </Link>
          </div>
        </section>

        <section className="crm-card px-5 py-4 text-sm" aria-labelledby="money-title">
          <h2 id="money-title" className="font-display m-0 text-base font-bold">
            Money
          </h2>
          <div className="mt-3 flex justify-between py-1.5">
            <span className="crm-muted">Trip value</span>
            <span className="tabular-nums">
              {money.totalPaise > 0 ? formatInr(money.totalPaise) : "—"}
            </span>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="crm-muted">Received</span>
            <span className="font-semibold text-[var(--crm-success)] tabular-nums">
              {money.received > 0 ? formatInr(money.received) : "—"}
            </span>
          </div>
          <div className="flex justify-between border-t border-[var(--crm-line)] py-2 pt-3 font-bold">
            <span>Outstanding</span>
            <span className="tabular-nums">
              {money.outstanding > 0 ? formatInr(money.outstanding) : "—"}
            </span>
          </div>
          {dealId ? (
            <Link
              href={`/admin/crm/requests/${dealId}#payments`}
              className="mt-2 inline-block font-semibold text-[var(--crm-accent)]"
            >
              Payments tab →
            </Link>
          ) : null}
        </section>

        {opsId ? (
          <section className="crm-card px-5 py-4 text-sm">
            <h2 className="font-display m-0 text-base font-bold">Ops snapshot</h2>
            <Link href={`/admin/crm/operations/${opsId}`} className="mt-2 inline-block font-semibold text-[var(--crm-accent)]">
              Open ops workspace →
            </Link>
          </section>
        ) : null}
      </aside>
    </div>
  );
}

function JourneyTabPanel({
  tab,
  dealId,
  opsId,
  travellerId,
}: {
  tab: JourneyTab;
  dealId: string | null;
  opsId?: string;
  travellerId: string;
}) {
  const copy: Record<Exclude<JourneyTab, "overview">, { title: string; body: string; href?: string; label?: string }> = {
    quote: {
      title: "Quote",
      body: "Frozen quote versions and margin approval (Q6) ship here. Use the quote builder on the linked deal today.",
      href: dealId ? `/admin/crm/quotes/${dealId}/build` : undefined,
      label: "Open quote builder",
    },
    payments: {
      title: "Payments",
      body: "Deposits, balance, TCS, and partner payouts — Journey L2 tab depth is in progress.",
      href: dealId ? `/admin/crm/requests/${dealId}#payments` : undefined,
      label: "Deal payments",
    },
    documents: {
      title: "Documents",
      body: "Passport, PAN, and visa checklist with traveller uploads — wired from trip ops documents gate.",
      href: opsId ? `/admin/crm/operations/${opsId}` : dealId ? `/admin/crm/requests/${dealId}` : undefined,
      label: "Open workspace",
    },
    partners: {
      title: "Partners & vouchers",
      body: "DMC confirmations and voucher PDFs unlock from the ready-to-travel checklist.",
      href: opsId ? `/admin/crm/operations/${opsId}` : `/admin/crm/partners`,
      label: opsId ? "Trip ops vouchers" : "Partner directory",
    },
    changes: {
      title: "Changes",
      body: "Post-booking change requests and repricing — Journey change tab ships in Phase 8.",
      href: dealId ? `/admin/crm/requests/${dealId}` : undefined,
      label: "Deal pipeline",
    },
    activity: {
      title: "Activity",
      body: "Disposition and comms timeline lives on the traveller profile.",
      href: `/admin/crm/leads/${travellerId}`,
      label: "Traveller profile",
    },
  };

  const panel = copy[tab as Exclude<JourneyTab, "overview">];
  if (!panel) return null;

  return (
    <section className="crm-card p-6">
      <h2 className="font-display m-0 text-xl font-bold">{panel.title}</h2>
      <p className="crm-muted mt-2 max-w-xl text-sm leading-relaxed">{panel.body}</p>
      {panel.href && panel.label ? (
        <Link href={panel.href} className="crm-btn-quiet mt-4 inline-block text-sm no-underline">
          {panel.label} →
        </Link>
      ) : null}
    </section>
  );
}

function DepartureCountdown({ days }: { days: number }) {
  return (
    <span className="text-right text-[13px] text-[var(--crm-ink-muted)]">
      <b className="block text-[22px] leading-7 text-[var(--crm-ink)]">{days} days</b>
      to departure
    </span>
  );
}
"use client";

import CrmDispositionDrawer from "@/components/admin/crm/CrmDispositionDrawer";
import { CrmLoadingState, CrmStatCardsSkeleton } from "@/components/admin/crm/fm0/CrmLoading";
import {
  CrmMyDayBookingsCard,
  CrmMyDayNoNextStepNotice,
  CrmMyDayTasksCard,
} from "@/components/admin/crm/CrmMyDaySidebar";
import CrmPage from "@/components/admin/crm/CrmPage";
import CrmTravellerQueueList from "@/components/admin/crm/CrmTravellerQueueList";
import { fetchMyDay, type CrmMyDayPayload, type CrmTravellerRecord } from "@/lib/adminCrmApi";
import { resolveCrmRole } from "@/lib/crm/crmRole";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type QueueTab = "overdue" | "dueToday" | "untouched";
type LqeTab = "toQualify" | "readyHandoff" | "pendingHandoff";

function greetingName(displayName: string) {
  const first = displayName.trim().split(/\s+/)[0];
  return first || "there";
}

export default function CrmMyDayPage() {
  const { profile } = useAdminAccess();
  const crmRole = profile ? resolveCrmRole(profile) : "travel_expert";
  const canTeamScope = crmRole === "admin" || crmRole === "team_lead";

  const [scope, setScope] = useState<"me" | "team">("me");
  const [tab, setTab] = useState<QueueTab>("overdue");
  const [lqeTab, setLqeTab] = useState<LqeTab>("toQualify");
  const [data, setData] = useState<CrmMyDayPayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [dispositionTraveller, setDispositionTraveller] = useState<CrmTravellerRecord | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    fetchMyDay(scope)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."))
      .finally(() => setLoading(false));
  }, [scope]);

  useEffect(() => {
    load();
  }, [load]);

  const hour = new Date().getHours();
  const salutation = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const name = profile ? greetingName(profile.displayName || profile.username) : "…";
  const dateLine = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const isLqe = crmRole === "lqe" || data?.crmRole === "lqe";
  const lqe = data?.lqe;
  const counts = data?.counts;
  const queue =
    tab === "overdue"
      ? data?.followUpQueue.overdue ?? []
      : tab === "dueToday"
        ? data?.followUpQueue.dueToday ?? []
        : data?.followUpQueue.untouched ?? [];

  const subtitle =
    counts && data
      ? `${dateLine} · ${counts.dueToday + counts.overdue} in follow-up queue · ${counts.tasksDueToday} tasks today`
      : dateLine;

  return (
    <>
      <CrmDispositionDrawer
        traveller={dispositionTraveller}
        open={dispositionTraveller != null}
        onClose={() => setDispositionTraveller(null)}
        onSaved={load}
      />
      <CrmPage
        title={`${salutation}, ${name}`}
        description={subtitle}
        actions={
          <PageActions
            canTeamScope={canTeamScope}
            scope={scope}
            setScope={setScope}
            loading={loading}
            load={load}
          />
        }
      >
        {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

        {isLqe && lqe ? (
          <LqeView
            lqe={lqe}
            lqeTab={lqeTab}
            setLqeTab={setLqeTab}
            loading={loading}
            data={data}
          />
        ) : (
          <TeView
            counts={counts}
            data={data}
            tab={tab}
            setTab={setTab}
            queue={queue}
            loading={loading}
            onLogOutcome={setDispositionTraveller}
            onRefresh={load}
          />
        )}
      </CrmPage>
    </>
  );
}

function PageActions({
  canTeamScope,
  scope,
  setScope,
  loading,
  load,
}: {
  canTeamScope: boolean;
  scope: "me" | "team";
  setScope: (s: "me" | "team") => void;
  loading: boolean;
  load: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {canTeamScope ? (
        <div className="crm-segmented" role="group" aria-label="Show work for">
          <button type="button" aria-pressed={scope === "me"} onClick={() => setScope("me")}>
            Me
          </button>
          <button type="button" aria-pressed={scope === "team"} onClick={() => setScope("team")}>
            My team
          </button>
        </div>
      ) : null}
      <button type="button" className="crm-btn-quiet text-sm" onClick={load} disabled={loading}>
        Refresh
      </button>
    </div>
  );
}

function TeView({
  counts,
  data,
  tab,
  setTab,
  queue,
  loading,
  onLogOutcome,
  onRefresh,
}: {
  counts: CrmMyDayPayload["counts"] | undefined;
  data: CrmMyDayPayload | null;
  tab: QueueTab;
  setTab: (t: QueueTab) => void;
  queue: CrmTravellerRecord[];
  loading: boolean;
  onLogOutcome: (t: CrmTravellerRecord) => void;
  onRefresh: () => void;
}) {
  const tabDefs: { id: QueueTab; label: string; count: number }[] = [
    { id: "overdue", label: "Overdue", count: counts?.overdue ?? 0 },
    { id: "dueToday", label: "Today", count: counts?.dueToday ?? 0 },
    { id: "untouched", label: "Untouched", count: counts?.untouched ?? 0 },
  ];

  return (
    <div className="flex flex-col gap-6">
      {loading && !data ? (
        <CrmStatCardsSkeleton count={4} />
      ) : counts ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Overdue follow-ups" value={counts.overdue} tone="danger" />
          <StatCard label="Due today" value={counts.dueToday} tone="warning" />
          <StatCard label="Untouched new leads" value={counts.untouched} tone="ocean" />
          <StatCard
            label="Tasks done today"
            value={counts.tasksDoneToday}
            suffix={data?.taskProgress?.target != null ? `of ${data.taskProgress.target}` : undefined}
            tone="success"
          />
        </div>
      ) : null}

      <div className="flex flex-wrap items-start gap-6">
        <section className="crm-card min-w-0 flex-[2_1_560px] overflow-hidden" aria-labelledby="follow-up-queue">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5">
            <h2 id="follow-up-queue" className="font-display m-0 text-xl font-bold text-[var(--crm-ink)]">
              Follow-up queue
            </h2>
            <Link href="/admin/crm/leads" className="text-sm font-semibold text-[var(--crm-accent)]">
              Open as list
            </Link>
          </div>
          <div
            role="tablist"
            aria-label="Follow-up buckets"
            className="mt-3 flex gap-6 border-b border-[var(--crm-line)] px-6"
          >
            {tabDefs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className="crm-tab-underline"
                onClick={() => setTab(t.id)}
              >
                {t.label} ({t.count})
              </button>
            ))}
          </div>
          {loading && !data ? (
            <CrmLoadingState message="Loading your queue…" className="py-12" />
          ) : (
            <CrmTravellerQueueList
              travellers={queue}
              variant="rows"
              highlightOverdue={tab === "overdue"}
              emptyMessage={
                tab === "untouched" ? "No untouched pre-qualified leads." : "You're clear in this bucket."
              }
              onLogOutcome={onLogOutcome}
            />
          )}
        </section>

        <aside className="flex min-w-[280px] flex-1 flex-col gap-6">
          <CrmMyDayNoNextStepNotice travellers={data?.noNextStep ?? []} />
          <CrmMyDayTasksCard
            tasks={data?.tasksDueToday ?? []}
            doneToday={data?.counts.tasksDoneToday ?? 0}
            target={data?.taskProgress?.target}
            onChanged={onRefresh}
          />
          <CrmMyDayBookingsCard items={data?.bookingsNeedYou ?? []} />
        </aside>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  suffix,
  tone = "default",
}: {
  label: string;
  value: number;
  suffix?: string;
  tone?: "default" | "danger" | "warning" | "ocean" | "success";
}) {
  const labelColor =
    tone === "danger"
      ? "text-[var(--crm-danger)]"
      : tone === "warning"
        ? "text-[var(--crm-warning)]"
        : tone === "ocean"
          ? "text-[var(--crm-ocean)]"
          : tone === "success"
            ? "text-[var(--crm-success)]"
            : "text-[var(--crm-ink-muted)]";
  return (
    <div className="crm-card flex flex-col gap-1.5 px-5 py-4">
      <span className={`text-sm font-semibold ${labelColor}`}>{label}</span>
      <span className="text-[32px] leading-[38px] font-bold tabular-nums text-[var(--crm-ink)]">
        {value}
        {suffix ? <span className="crm-muted ml-2 text-sm font-medium">{suffix}</span> : null}
      </span>
    </div>
  );
}

function LqeView({
  lqe,
  lqeTab,
  setLqeTab,
  loading,
  data,
}: {
  lqe: NonNullable<CrmMyDayPayload["lqe"]>;
  lqeTab: LqeTab;
  setLqeTab: (t: LqeTab) => void;
  loading: boolean;
  data: CrmMyDayPayload | null;
}) {
  const tabs: { id: LqeTab; label: string; count: number }[] = [
    { id: "toQualify", label: "To qualify", count: lqe.counts.toQualify },
    { id: "readyHandoff", label: "Ready to hand off", count: lqe.counts.readyHandoff },
    { id: "pendingHandoff", label: "Pending accept", count: lqe.counts.pendingHandoff },
  ];
  const bucket =
    lqeTab === "toQualify"
      ? lqe.toQualify
      : lqeTab === "readyHandoff"
        ? lqe.readyHandoff
        : lqe.pendingHandoff;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="To qualify (6/6)" value={lqe.counts.toQualify} tone="warning" />
        <StatCard label="Ready to hand off" value={lqe.counts.readyHandoff} tone="ocean" />
        <StatCard label="Pending TE accept" value={lqe.counts.pendingHandoff} tone="default" />
      </div>
      <section className="crm-card overflow-hidden">
        <div role="tablist" className="flex flex-wrap gap-6 border-b border-[var(--crm-line)] px-6 pt-4">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={lqeTab === t.id}
              className="crm-tab-underline"
              onClick={() => setLqeTab(t.id)}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>
        {loading && !data ? (
          <CrmLoadingState message="Loading qualification queue…" className="py-12" />
        ) : (
          <CrmTravellerQueueList
            travellers={bucket}
            variant="rows"
            showQualification
            emptyMessage="Nothing in this bucket."
          />
        )}
        <p className="crm-muted border-t border-[var(--crm-line)] px-6 py-3 text-xs">
          Score threshold for handoff: {lqe.qualifyThreshold}+ after all six fields are complete.
        </p>
      </section>
    </>
  );
}

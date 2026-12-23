"use client";

import CrmDispositionDrawer from "@/components/admin/crm/CrmDispositionDrawer";
import CrmHandoffDrawer from "@/components/admin/crm/CrmHandoffDrawer";
import CrmQualificationPanel from "@/components/admin/crm/CrmQualificationPanel";
import CrmTravellerDedupePanel from "@/components/admin/crm/CrmTravellerDedupePanel";
import {
  acceptHandoff,
  completeCrmTask,
  rejectHandoff,
  type CrmActivityRecord,
  type CrmJourneyRecord,
  type CrmTaskRecord,
  type CrmTravellerRecord,
} from "@/lib/adminCrmApi";
import {
  formatPhoneDisplay,
  stageChipClass,
  stageLabel,
  travellerInitials,
} from "@/lib/crm/leadsListUtils";
import CrmAutomationPausePanel from "@/components/admin/crm/CrmAutomationPausePanel";
import CrmNewTaskDrawer from "@/components/admin/crm/CrmNewTaskDrawer";
import CrmTravellerContactActions from "@/components/admin/crm/CrmTravellerContactActions";
import { boardCardFollowUp } from "@/lib/crm/leadsBoardUtils";
import Link from "next/link";
import { useState } from "react";

type ProfileComposerTab = "note" | "activity" | "followup" | "task";

function formatWhen(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function lifecycleStep(traveller: CrmTravellerRecord) {
  const st = traveller.stage;
  if (st === "CUSTOMER") return 2;
  if (st === "QUALIFIED") return 1;
  return 0;
}

export default function CrmTravellerProfileView({
  traveller,
  journeys,
  activities,
  tasks,
  canQualify,
  canPauseAutomations,
  onRefresh,
}: {
  traveller: CrmTravellerRecord;
  journeys: CrmJourneyRecord[];
  activities: CrmActivityRecord[];
  tasks: CrmTaskRecord[];
  canQualify: boolean;
  canPauseAutomations?: boolean;
  onRefresh: () => void;
}) {
  const [dispositionOpen, setDispositionOpen] = useState(false);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [taskDrawerOpen, setTaskDrawerOpen] = useState(false);
  const [composerTab, setComposerTab] = useState<ProfileComposerTab>("activity");
  const step = lifecycleStep(traveller);
  const overdue =
    traveller.nextFollowUpAt && new Date(traveller.nextFollowUpAt) < new Date();

  async function completeTask(task: CrmTaskRecord) {
    await completeCrmTask(task.id, {});
    onRefresh();
  }

  return (
    <>
      <CrmHandoffDrawer
        traveller={traveller}
        open={handoffOpen}
        onClose={() => setHandoffOpen(false)}
        onSaved={onRefresh}
      />
      <CrmDispositionDrawer
        traveller={traveller}
        open={dispositionOpen}
        onClose={() => setDispositionOpen(false)}
        onSaved={onRefresh}
      />
      <CrmNewTaskDrawer
        open={taskDrawerOpen}
        onClose={() => setTaskDrawerOpen(false)}
        onCreated={onRefresh}
        defaultTravellerId={traveller.id}
      />

      <nav aria-label="Breadcrumb" className="mb-5 text-sm">
        <Link href="/admin/crm/leads/board" className="font-semibold text-[var(--crm-accent)]">
          Leads
        </Link>
        <span className="crm-muted"> › {traveller.name}</span>
      </nav>

      <section className="crm-card mb-5 flex flex-col gap-5 p-6">
        <div className="flex flex-wrap items-start gap-5">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[var(--crm-ink)] text-[22px] font-bold text-white">
            {travellerInitials(traveller.name)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display m-0 text-[28px] leading-9 font-bold">{traveller.name}</h1>
              <span className={`crm-chip h-[26px] min-h-0 ${stageChipClass(traveller.stage)}`}>
                {stageLabel(traveller.stage)}
              </span>
              <span className="crm-chip crm-chip--upcoming h-[26px] min-h-0">{traveller.status}</span>
            </div>
            <p className="crm-muted m-0 mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <span>{formatPhoneDisplay(traveller.phoneE164)}</span>
              {traveller.email ? <span>{traveller.email}</span> : null}
              {traveller.destinationLabel ? <span>{traveller.destinationLabel}</span> : null}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {traveller.score != null && traveller.score >= 80 ? (
                <span className="crm-tag bg-[#fff4e0] text-[var(--crm-warning)]">Hot lead</span>
              ) : null}
              {traveller.leadSource ? (
                <span className="crm-tag bg-[var(--crm-soft)] text-[var(--crm-ink)]">
                  Source: {traveller.leadSource}
                </span>
              ) : null}
              {traveller.decisionMaker ? (
                <span className="crm-tag bg-[var(--crm-soft)] text-[var(--crm-ink)]">
                  DM: {traveller.decisionMaker}
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CrmTravellerContactActions
              name={traveller.name}
              phoneE164={traveller.phoneE164}
              email={traveller.email}
            />
            {traveller.legacyDealId ? (
              <Link
                href={`/admin/crm/requests/${traveller.legacyDealId}`}
                className="crm-btn-quiet text-sm"
              >
                Open deal
              </Link>
            ) : null}
            {traveller.handoffStatus === "pending_accept" ? (
              <>
                <button
                  type="button"
                  className="crm-btn-primary text-sm"
                  onClick={() => void acceptHandoff(traveller.id).then(onRefresh)}
                >
                  Accept handoff
                </button>
                <button
                  type="button"
                  className="crm-btn-quiet text-sm"
                  onClick={() =>
                    void rejectHandoff(traveller.id, { note: "Send back to qualification" }).then(
                      onRefresh,
                    )
                  }
                >
                  Send back
                </button>
              </>
            ) : null}
            {canQualify && traveller.stage === "PRE_QUALIFIED" ? (
              <button
                type="button"
                className="crm-btn-quiet text-sm"
                onClick={() => setHandoffOpen(true)}
              >
                Qualify & hand over
              </button>
            ) : null}
            <button
              type="button"
              className="crm-btn-quiet text-sm"
              onClick={() => setDispositionOpen(true)}
            >
              Change status
            </button>
            {traveller.legacyDealId ? (
              <Link
                href={`/admin/crm/requests/${traveller.legacyDealId}`}
                className="crm-btn-primary text-sm"
              >
                Plan new journey
              </Link>
            ) : (
              <Link href="/admin/crm/quotes" className="crm-btn-primary text-sm">
                Plan new journey
              </Link>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-x-8 gap-y-2 border-t border-[var(--crm-line)] pt-4 text-sm">
          <span>
            <span className="crm-muted">Owner </span>
            <b>{traveller.ownerId || "—"}</b>
          </span>
          <span>
            <span className="crm-muted">Journeys </span>
            <b>{journeys.length}</b>
          </span>
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="crm-muted">Next follow-up</span>
            {!traveller.nextFollowUpAt ? (
              <span className="crm-chip crm-chip--overdue h-[26px] min-h-0">No next step</span>
            ) : (
              <span
                className={`crm-chip h-[26px] min-h-0 ${boardCardFollowUp(traveller).cls}`}
              >
                {overdue ? "Overdue · " : ""}
                {formatWhen(traveller.nextFollowUpAt)}
              </span>
            )}
          </span>
        </div>

        <ol
          aria-label="Lifecycle"
          className="m-0 grid list-none grid-cols-3 gap-2 p-0 text-sm"
        >
          {["Pre-qualified", "Qualified", "Customer"].map((label, i) => (
            <li
              key={label}
              aria-current={step === i ? "step" : undefined}
              className={`rounded-xl px-3.5 py-2.5 ${
                step === i
                  ? "bg-[var(--crm-ink)] font-bold text-white"
                  : i < step
                    ? "bg-[var(--crm-soft)]"
                    : "border border-dashed border-[var(--crm-line-strong)] text-[var(--crm-ink-muted)]"
              }`}
            >
              {i < step ? "✓ " : step === i ? "● " : ""}
              {label}
            </li>
          ))}
        </ol>
      </section>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[2_1_520px] flex-col gap-5">
          <CrmTravellerDedupePanel traveller={traveller} onMerged={onRefresh} />
          {canQualify ? <CrmQualificationPanel traveller={traveller} onSaved={onRefresh} /> : null}

          <section className="crm-card overflow-hidden" aria-label="Add to timeline">
            <div
              role="tablist"
              aria-label="Timeline composer"
              className="flex gap-6 border-b border-[var(--crm-line)] px-5"
            >
              {(
                [
                  ["note", "Note"],
                  ["activity", "Log activity"],
                  ["followup", "Follow-up"],
                  ["task", "Task"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={composerTab === id}
                  className="crm-profile-tab"
                  onClick={() => {
                    setComposerTab(id);
                    if (id === "activity" || id === "followup") setDispositionOpen(true);
                    if (id === "task") setTaskDrawerOpen(true);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-3 px-5 py-4">
              <p className="crm-muted m-0 text-sm">
                {composerTab === "activity"
                  ? "Log channel, outcome, and next follow-up in the disposition sheet."
                  : "Use Change status or pick Log activity to open the disposition sheet."}
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  className="crm-btn-quiet text-sm"
                  onClick={() => setDispositionOpen(true)}
                >
                  Log activity
                </button>
              </div>
            </div>
          </section>

          <section className="crm-card p-5" aria-labelledby="activity-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="activity-heading" className="font-display m-0 text-xl font-bold">
                Activity
              </h2>
              <span className="crm-muted text-sm">All · Calls · Messages · Status · Tasks</span>
            </div>
            {overdue && traveller.nextFollowUpAt ? (
              <FollowUpOverdueItem due={traveller.nextFollowUpAt} />
            ) : null}
            {activities.length === 0 ? (
              <p className="crm-muted mt-4 text-sm">No activities logged yet.</p>
            ) : (
              <ul className="mt-4 flex list-none flex-col gap-4 p-0">
                {activities.map((a) => (
                  <li key={a.id} className="crm-timeline-item text-sm">
                    <span className={`crm-timeline-dot ${activityDotClass(a)}`}>
                      {activityGlyph(a)}
                    </span>
                    <div>
                      <p className="m-0 text-[15px] font-semibold capitalize">
                        {a.channel}
                        {a.outcome ? ` · ${a.outcome.replace(/_/g, " ")}` : ""}
                        {a.statusAfter != null && String(a.statusAfter) !== "" ? (
                          <span className="crm-muted font-normal">
                            {" "}
                            · Status: {String(a.statusAfter)}
                          </span>
                        ) : null}
                        {a.automated ? " · auto" : ""}
                      </p>
                      {a.note ? (
                        <p className="m-0 mt-1 text-[15px] leading-[22px]">{a.note}</p>
                      ) : null}
                      <p className="crm-muted m-0 mt-1 text-[13px]">{formatWhen(a.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
          <section className="crm-card p-5">
            <h2 className="font-display m-0 text-lg font-bold">Journeys</h2>
            {journeys.length === 0 ? (
              <p className="crm-muted mt-2 text-sm">No journeys yet.</p>
            ) : (
              <ul className="mt-3 flex list-none flex-col gap-2 p-0">
                {journeys.map((j, idx) => {
                  const active = idx === 0;
                  return (
                    <li key={j.id}>
                      <Link
                        href={`/admin/crm/journeys/${j.id}`}
                        className={`flex flex-col gap-1 rounded-xl p-3 no-underline ${
                          active
                            ? "border-[1.5px] border-[var(--crm-ocean)] text-[var(--crm-ink)]"
                            : "border border-[var(--crm-line)] text-[var(--crm-ink)]"
                        }`}
                      >
                        <span className="flex justify-between gap-2">
                          <b className="text-sm">{j.destinationLabel || j.journeyNumber}</b>
                          <span className="crm-tag bg-[var(--crm-soft)] text-[var(--crm-ink)]">
                            {j.journeyStatus}
                          </span>
                        </span>
                        <span className="crm-muted text-[13px]">
                          {j.journeyNumber}
                          {j.departureDate ? ` · ${j.departureDate}` : ""}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="crm-muted m-0 mt-3 text-[13px]">
              Journey statuses run Planning → Quoted → Booked → Ready to travel → Completed. A new
              journey reuses the same traveller.
            </p>
          </section>

          <section className="crm-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display m-0 text-lg font-bold">
                Open tasks · {tasks.length}
              </h2>
              <button
                type="button"
                className="text-sm font-semibold text-[var(--crm-accent)]"
                onClick={() => setTaskDrawerOpen(true)}
              >
                + Add
              </button>
            </div>
            {tasks.length === 0 ? (
              <p className="crm-muted mt-2 text-sm">No open tasks.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {tasks.slice(0, 5).map((task) => (
                  <li key={task.id} className="flex gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1 h-[18px] w-[18px] accent-[var(--crm-ocean)]"
                      aria-label={`Done: ${task.title}`}
                      onChange={() => void completeTask(task)}
                    />
                    <span>
                      <b className="block">{task.title}</b>
                      <span className="crm-muted text-[13px]">
                        {task.dueAt
                          ? new Date(task.dueAt).toLocaleString("en-IN", {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                            })
                          : "No due date"}
                        {" · "}
                        {task.status}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <CrmAutomationPausePanel
            travellerId={traveller.id}
            canEdit={Boolean(canPauseAutomations)}
          />

          <section className="crm-card p-5">
            <h2 className="font-display m-0 text-lg font-bold">Preferences</h2>
            <dl className="crm-profile-kv mt-3">
              <dt>Budget</dt>
              <dd>{traveller.budgetBand || "—"}</dd>
              <dt>Departure</dt>
              <dd>{traveller.departureDate || "—"}</dd>
              <dt>Travellers</dt>
              <dd>{traveller.travelersCount != null ? traveller.travelersCount : "—"}</dd>
              {traveller.tripSummary ? (
                <>
                  <dt>Notes</dt>
                  <dd>{traveller.tripSummary}</dd>
                </>
              ) : null}
            </dl>
          </section>

          <section className="crm-card p-5">
            <h2 className="font-display m-0 text-lg font-bold">Documents</h2>
            <p className="crm-muted m-0 mt-2 text-sm">
              Passport and insurance checks ship with Journey documents (L3). Until then, use journey
              hub or deal workflow for uploads.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}

function FollowUpOverdueItem({ due }: { due: string }) {
  return (
    <div className="crm-timeline-item mt-4">
      <span className="crm-timeline-dot bg-[var(--crm-danger-soft)] text-[var(--crm-danger)]">
        ⏱
      </span>
      <div>
        <p className="m-0 text-[15px] font-bold">Follow-up overdue</p>
        <p className="crm-muted m-0 text-sm">Was due {formatWhen(due)}</p>
      </div>
    </div>
  );
}

function activityDotClass(a: CrmActivityRecord) {
  if (a.outcome === "connected" || a.outcome === "replied_whatsapp_email") {
    return "bg-[var(--crm-success-soft)] text-[var(--crm-success)]";
  }
  if (a.outcome === "no_answer" || a.outcome === "busy") {
    return "bg-[var(--crm-warning-soft)] text-[var(--crm-warning)]";
  }
  if (a.automated) return "bg-[var(--crm-ink)] text-white";
  return "";
}

function activityGlyph(a: CrmActivityRecord) {
  const ch = a.channel.trim().toLowerCase();
  if (ch.startsWith("whats")) return "W";
  if (ch === "email") return "@";
  if (ch === "call") return "☎";
  return a.channel.slice(0, 1).toUpperCase();
}
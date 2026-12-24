"use client";

import CrmDispositionDrawer from "@/components/admin/crm/CrmDispositionDrawer";
import type { CrmPipelineConfig, CrmTravellerRecord } from "@/lib/adminCrmApi";
import {
  boardCardFollowUp,
  columnsForStageTab,
  qualificationBar,
  travellerDetailLine,
  travellerInitials,
  untouchedWaitChip,
  type BoardColumn,
  type BoardStageTab,
  BOARD_STAGE_TABS,
  countTravellersInStage,
} from "@/lib/crm/leadsBoardUtils";
import CrmFilterSelect from "@/components/admin/crm/CrmFilterSelect";
import {
  applyTravellerFilters,
  EMPTY_TRAVELLER_FILTERS,
  uniqueFilterOptions,
  type TravellerListFilters,
} from "@/lib/crm/travellerFilters";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import Link from "next/link";
import { useMemo, useState } from "react";

export default function CrmLeadsBoard({
  travellers,
  pipeline,
  onRefresh,
}: {
  travellers: CrmTravellerRecord[];
  pipeline: CrmPipelineConfig;
  onRefresh: () => void;
}) {
  const { profile } = useAdminAccess();
  const username = profile?.username ?? "";
  const [stageTab, setStageTab] = useState<BoardStageTab>("PRE_QUALIFIED");
  const [filters, setFilters] = useState<TravellerListFilters>(EMPTY_TRAVELLER_FILTERS);
  const filteredTravellers = useMemo(
    () => applyTravellerFilters(travellers, filters, username),
    [travellers, filters, username],
  );
  const filterOptions = useMemo(() => uniqueFilterOptions(travellers), [travellers]);
  const columns = useMemo(() => columnsForStageTab(pipeline, stageTab), [pipeline, stageTab]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTargetStatus, setDropTargetStatus] = useState<string | null>(null);
  const [dispositionTarget, setDispositionTarget] = useState<{
    traveller: CrmTravellerRecord;
    status: string;
    stage: string;
  } | null>(null);

  function cardsForStatus(status: string) {
    return filteredTravellers.filter(
      (t) => t.status === status && columnVisibleForTraveller(t, stageTab),
    );
  }

  function columnVisibleForTraveller(t: CrmTravellerRecord, tab: BoardStageTab) {
    if (tab === "CUSTOMER") return t.stage === "CUSTOMER";
    if (tab === "PRE_QUALIFIED") {
      if (t.stage === "PRE_QUALIFIED") return true;
      return t.status === "Lost" || t.status === "Not interested";
    }
    return t.stage === "QUALIFIED";
  }

  function onDropColumn(col: BoardColumn, travellerId: string) {
    const traveller = filteredTravellers.find((t) => t.id === travellerId);
    if (!traveller || traveller.status === col.status) return;
    setDispositionTarget({ traveller, status: col.status, stage: col.stage });
  }

  return (
    <>
      <CrmDispositionDrawer
        traveller={
          dispositionTarget
            ? { ...dispositionTarget.traveller, status: dispositionTarget.status }
            : null
        }
        open={Boolean(dispositionTarget)}
        onClose={() => setDispositionTarget(null)}
        onSaved={() => {
          setDispositionTarget(null);
          onRefresh();
        }}
        presetStatus={dispositionTarget?.status}
        presetStage={dispositionTarget?.stage}
      />

      <div
        role="tablist"
        aria-label="Stage"
        className="mb-4 flex flex-wrap items-center gap-2"
      >
        {BOARD_STAGE_TABS.map((tab) => {
          const count = countTravellersInStage(filteredTravellers, tab.id);
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={stageTab === tab.id}
              className="crm-board-stage-tab"
              onClick={() => setStageTab(tab.id)}
            >
              {tab.label} · {count}
            </button>
          );
        })}
        <span className="min-w-[8px] flex-1" />
        <CrmFilterSelect
          label="Owner"
          value={filters.ownerId}
          options={[
            { value: "", label: "All" },
            { value: "__me__", label: "Me" },
            ...filterOptions.ownerId.map((v) => ({ value: v, label: v })),
          ]}
          onChange={(ownerId) => setFilters((f) => ({ ...f, ownerId }))}
        />
        <CrmFilterSelect
          label="Source"
          value={filters.leadSource}
          options={[
            { value: "", label: "All" },
            ...filterOptions.leadSource.map((v) => ({ value: v, label: v })),
          ]}
          onChange={(leadSource) => setFilters((f) => ({ ...f, leadSource }))}
        />
        <CrmFilterSelect
          label="Destination"
          value={filters.destination}
          options={[
            { value: "", label: "All" },
            ...filterOptions.destination.map((v) => ({ value: v, label: v })),
          ]}
          onChange={(destination) => setFilters((f) => ({ ...f, destination }))}
        />
        <CrmFilterSelect
          label="Status"
          value={filters.status}
          options={[
            { value: "", label: "All" },
            ...filterOptions.status.map((v) => ({ value: v, label: v })),
          ]}
          onChange={(status) => setFilters((f) => ({ ...f, status }))}
        />
        <CrmFilterSelect
          label="Follow-up"
          value={filters.followUp}
          options={[
            { value: "all", label: "All" },
            { value: "overdue", label: "Overdue" },
            { value: "today", label: "Today" },
            { value: "none", label: "No next step" },
          ]}
          onChange={(followUp) =>
            setFilters((f) => ({ ...f, followUp: followUp as TravellerListFilters["followUp"] }))
          }
        />
      </div>

      <aside className="flex gap-4 overflow-x-auto pb-2" aria-label="Pipeline columns">
        {columns.map((col) => {
          const cards = cardsForStatus(col.status);
          const isDropTarget = dropTargetStatus === col.status && draggingId != null;
          return (
            <section
              key={`${col.stage}-${col.status}`}
              aria-label={col.label}
              className={`crm-board-col shrink-0 ${col.narrow ? "crm-board-col--terminal" : ""} ${
                isDropTarget ? "crm-board-col--drop-target" : ""
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setDropTargetStatus(col.status);
              }}
              onDragLeave={() => {
                if (dropTargetStatus === col.status) setDropTargetStatus(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/traveller-id") || draggingId;
                if (id) onDropColumn(col, id);
                setDraggingId(null);
                setDropTargetStatus(null);
              }}
            >
              <header className="crm-board-col-head">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: col.dotColor }}
                  aria-hidden
                />
                {col.label}
                <span className="crm-muted font-medium">{cards.length}</span>
              </header>

              {isDropTarget && draggingId ? (
                <p className="crm-board-drop-hint m-0">
                  Drop to mark {col.label} · you&apos;ll log the disposition next
                </p>
              ) : null}

              <div className="flex max-h-[min(70vh,640px)] flex-col gap-3 overflow-y-auto">
                {cards.map((t) => (
                  <BoardLeadCard
                    key={t.id}
                    traveller={t}
                    dragging={draggingId === t.id}
                    onDragStart={(id) => setDraggingId(id)}
                    onDragEnd={() => setDraggingId(null)}
                  />
                ))}
              </div>

              {col.status === "Untouched" ? (
                <p className="crm-muted m-0 px-1 text-[13px] leading-[18px]">
                  Clock shows time since the lead arrived. Target: first contact within 30 min.
                </p>
              ) : null}
            </section>
          );
        })}
      </aside>

      <p className="crm-muted mt-3 text-xs">
        Drag a card to another column to open the disposition sheet and update pipeline status.
      </p>
    </>
  );
}

function BoardLeadCard({
  traveller: t,
  dragging,
  onDragStart,
  onDragEnd,
}: {
  traveller: CrmTravellerRecord;
  dragging: boolean;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
}) {
  const untouched = t.status === "Untouched" ? untouchedWaitChip(t) : null;
  const followUp = t.status !== "Untouched" ? boardCardFollowUp(t) : null;
  const qual = t.qualification;

  return (
    <article
      draggable
      onDragStart={(e) => {
        onDragStart(t.id);
        e.dataTransfer.setData("text/traveller-id", t.id);
      }}
      onDragEnd={onDragEnd}
      className={`crm-board-card active:cursor-grabbing ${dragging ? "crm-board-card--dragging" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          href={`/admin/crm/leads/${t.id}`}
          className="font-bold text-[var(--crm-ink)] no-underline hover:text-[var(--crm-accent)]"
          onClick={(e) => e.stopPropagation()}
        >
          {t.name || "Unnamed"}
        </Link>
        {untouched ? (
          <span className={`crm-chip h-[22px] min-h-0 ${untouched.cls}`}>{untouched.label}</span>
        ) : null}
      </div>
      <p className="crm-muted m-0 text-[13px] leading-[18px]">{travellerDetailLine(t)}</p>
      {t.lastNote && t.status === "Attempting contact" ? (
        <p className="crm-muted m-0 text-[13px]">{t.lastNote}</p>
      ) : null}
      {qual && t.stage === "PRE_QUALIFIED" ? (
        <>
          <p
            className={`m-0 text-[13px] font-semibold ${
              qual.readyToHandoff ? "text-[var(--crm-success)]" : "text-[var(--crm-ocean)]"
            }`}
          >
            Qualification {qual.complete} of {qual.total}
            {qual.readyToHandoff ? " · ready to move" : ""}
          </p>
          <div className="h-1.5 rounded-full bg-[var(--crm-soft)]">
            <div
              className="h-full rounded-full bg-[var(--crm-ocean)]"
              style={{ width: `${qualificationBar(qual.complete, qual.total)}%` }}
            />
          </div>
        </>
      ) : null}
      <footer className="flex items-center gap-2">
        {t.leadSource ? (
          <span className="rounded-full bg-[var(--crm-soft)] px-2.5 py-0.5 text-[13px] font-semibold text-[var(--crm-ink)]">
            {t.leadSource}
          </span>
        ) : null}
        {followUp ? (
          <span className={`crm-chip h-[22px] min-h-0 ${followUp.cls}`}>{followUp.label}</span>
        ) : null}
        <span className="flex-1" />
        <span className="crm-board-avatar" title={t.ownerId}>
          {travellerInitials(t.ownerId || "?")}
        </span>
      </footer>
    </article>
  );
}
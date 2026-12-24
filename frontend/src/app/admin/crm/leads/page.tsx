"use client";

import CrmLeadsTable from "@/components/admin/crm/CrmLeadsTable";
import CrmLeadsViewToggle from "@/components/admin/crm/CrmLeadsViewToggle";
import { CrmTableRowsSkeleton } from "@/components/admin/crm/fm0/CrmLoading";
import CrmPage from "@/components/admin/crm/CrmPage";
import CrmTravellerQueueList from "@/components/admin/crm/CrmTravellerQueueList";
import { fetchLeadScoreWeights, fetchTravellersList } from "@/lib/adminCrmApi";
import CrmFilterSelect from "@/components/admin/crm/CrmFilterSelect";
import CrmLeadsBulkDrawer from "@/components/admin/crm/CrmLeadsBulkDrawer";
import {
  applyLeadsView,
  type LeadsSavedView,
  viewCounts,
} from "@/lib/crm/leadsListUtils";
import {
  applyTravellerFilters,
  EMPTY_TRAVELLER_FILTERS,
  uniqueFilterOptions,
  type TravellerListFilters,
} from "@/lib/crm/travellerFilters";
import { resolveCrmRole } from "@/lib/crm/crmRole";
import { useCrmTravellerListScope } from "@/lib/crm/useCrmTravellerListScope";
import { useAdminAccess } from "@/hooks/useAdminAccess";
import Link from "next/link";
import type { CrmTravellerRecord } from "@/lib/adminCrmApi";
import { useCallback, useEffect, useMemo, useState } from "react";

const VIEW_TABS: { id: LeadsSavedView; label: string }[] = [
  { id: "all", label: "All open" },
  { id: "mine", label: "My leads" },
  { id: "no_next_step", label: "No next step" },
  { id: "untouched", label: "Untouched" },
  { id: "hot", label: "Hot" },
];

function sortedTravellers(list: CrmTravellerRecord[], lqe: boolean) {
  if (!lqe) return list;
  return [...list].sort((a, b) => {
    const ca = a.qualification?.complete ?? 0;
    const cb = b.qualification?.complete ?? 0;
    if (ca !== cb) return ca - cb;
    return (a.score ?? 0) - (b.score ?? 0);
  });
}

export default function CrmLeadsPage() {
  const { profile, ready } = useAdminAccess();
  const role = profile ? resolveCrmRole(profile) : "travel_expert";
  const username = profile?.username ?? "";
  const isLqe = role === "lqe";
  const canTeam = role === "admin" || role === "team_lead";
  const [scope, setScope] = useCrmTravellerListScope(canTeam, ready);
  const [savedView, setSavedView] = useState<LeadsSavedView>("all");
  const [hotMin, setHotMin] = useState(80);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [travellers, setTravellers] = useState<CrmTravellerRecord[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState<TravellerListFilters>(EMPTY_TRAVELLER_FILTERS);
  const [bulkOpen, setBulkOpen] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetchTravellersList(scope),
      fetchLeadScoreWeights().catch(() => null),
    ])
      .then(([list, weights]) => {
        setTravellers(list);
        if (weights?.tierHotMin != null) setHotMin(weights.tierHotMin);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."))
      .finally(() => setLoading(false));
  }, [scope]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(
    () => viewCounts(travellers, username, hotMin),
    [travellers, username, hotMin],
  );

  const filterOptions = useMemo(() => uniqueFilterOptions(travellers), [travellers]);

  const visible = useMemo(() => {
    const base = sortedTravellers(travellers, isLqe);
    const viewed = applyLeadsView(base, savedView, { username, hotMin });
    return applyTravellerFilters(viewed, filters, username);
  }, [travellers, isLqe, savedView, username, hotMin, filters]);

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll(checked: boolean) {
    setSelectedIds(checked ? new Set(visible.map((t) => t.id)) : new Set());
  }

  const selectedCount = selectedIds.size;

  return (
    <CrmPage
      title={isLqe ? "All pre-qualified" : "Leads"}
      description={
        isLqe
          ? "Complete six qualification fields and reach the score threshold before handoff."
          : "Traveller pipeline — board for stage work, list for triage and bulk actions."
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {canTeam ? (
            <div className="crm-segmented" role="group" aria-label="Scope">
              <button type="button" aria-pressed={scope === "me"} onClick={() => setScope("me")}>
                Me
              </button>
              <button type="button" aria-pressed={scope === "team"} onClick={() => setScope("team")}>
                Team
              </button>
            </div>
          ) : null}
          {!isLqe ? <CrmLeadsViewToggle active="list" /> : null}
          <Link href="/admin/crm/leads/import" className="crm-btn-quiet text-sm no-underline">
            Import
          </Link>
          <Link href="/admin/crm/leads/new" className="crm-btn-primary text-sm">
            + New lead
          </Link>
        </div>
      }
    >
      {!isLqe ? (
        <>
          <div
            role="tablist"
            aria-label="Saved views"
            className="mb-3 flex flex-wrap gap-6 border-b border-[var(--crm-line)]"
          >
            {VIEW_TABS.map((tab) => {
              const active = savedView === tab.id;
              const count = counts[tab.id];
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSavedView(tab.id)}
                  className="crm-tab-underline"
                >
                  {tab.label} · {count}
                </button>
              );
            })}
          </div>
          <div className="mb-4 flex flex-wrap gap-2">
            <CrmFilterSelect
              label="Stage"
              value={filters.stage}
              options={[
                { value: "", label: "All" },
                ...filterOptions.stage.map((v) => ({ value: v, label: v.replace(/_/g, " ") })),
              ]}
              onChange={(stage) => setFilters((f) => ({ ...f, stage }))}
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
              label="Source"
              value={filters.leadSource}
              options={[
                { value: "", label: "All" },
                ...filterOptions.leadSource.map((v) => ({ value: v, label: v })),
              ]}
              onChange={(leadSource) => setFilters((f) => ({ ...f, leadSource }))}
            />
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
              label="Destination"
              value={filters.destination}
              options={[
                { value: "", label: "All" },
                ...filterOptions.destination.map((v) => ({ value: v, label: v })),
              ]}
              onChange={(destination) => setFilters((f) => ({ ...f, destination }))}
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
        </>
      ) : null}

      <CrmLeadsBulkDrawer
        open={bulkOpen}
        selectedIds={[...selectedIds]}
        onClose={() => setBulkOpen(false)}
        onDone={() => {
          setSelectedIds(new Set());
          load();
        }}
      />

      {selectedCount > 0 ? (
        <div className="crm-bulk-bar mb-4">
          <b className="text-sm">{selectedCount} selected</b>
          <span className="flex-1" />
          <button
            type="button"
            className="h-9 rounded-full border border-[#7cc4f0] bg-transparent px-4 text-sm font-semibold text-white"
            onClick={() => setBulkOpen(true)}
          >
            Bulk actions…
          </button>
        </div>
      ) : null}

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {loading ? (
        <CrmTableRowsSkeleton rows={10} />
      ) : isLqe ? (
        <CrmTravellerQueueList
          travellers={visible}
          emptyMessage="No leads in this view."
          highlightOverdue={false}
          showQualification
        />
      ) : (
        <CrmLeadsTable
          travellers={visible}
          selectedIds={selectedIds}
          onToggleOne={toggleOne}
          onToggleAll={toggleAll}
          emptyMessage={
            scope === "me" && canTeam && travellers.length === 0
              ? "No leads assigned to you. Switch to Team to see the full pipeline."
              : undefined
          }
        />
      )}

      {!isLqe ? (
        <p className="mt-4 text-xs text-[var(--crm-ink-muted)]">
          Open a traveller for quotes and itinerary — legacy deal detail links from the profile when needed.{" "}
          <Link href="/admin/crm/leads/board" className="font-medium text-[var(--crm-accent)]">
            Board view
          </Link>
        </p>
      ) : null}
    </CrmPage>
  );
}

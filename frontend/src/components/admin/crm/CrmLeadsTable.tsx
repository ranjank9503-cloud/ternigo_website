"use client";

import type { CrmTravellerRecord } from "@/lib/adminCrmApi";
import {
  followUpChipClass,
  formatFollowUpLabel,
  formatPhoneDisplay,
  journeySummary,
  stageChipClass,
  stageLabel,
  travellerInitials,
} from "@/lib/crm/leadsListUtils";
import Link from "next/link";

function followUpChip(t: CrmTravellerRecord) {
  return (
    <span className={`crm-chip h-[26px] min-h-0 ${followUpChipClass(t, true)}`}>
      {formatFollowUpLabel(t.nextFollowUpAt, true)}
    </span>
  );
}

export default function CrmLeadsTable({
  travellers,
  selectedIds,
  onToggleOne,
  onToggleAll,
  emptyMessage,
}: {
  travellers: CrmTravellerRecord[];
  selectedIds: Set<string>;
  onToggleOne: (id: string) => void;
  onToggleAll: (checked: boolean) => void;
  emptyMessage?: string;
}) {
  const allSelected = travellers.length > 0 && travellers.every((t) => selectedIds.has(t.id));

  if (travellers.length === 0) {
    return (
      <p className="crm-card px-4 py-8 text-center text-[var(--crm-ink-muted)]">
        {emptyMessage ?? "No leads match this view."}
      </p>
    );
  }

  return (
    <div className="crm-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--crm-line)] text-[13px] font-semibold text-[var(--crm-ink-muted)]">
              <th className="w-10 px-4 py-3">
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={allSelected}
                  onChange={(e) => onToggleAll(e.target.checked)}
                  className="h-5 w-5 accent-[var(--crm-ocean)]"
                />
              </th>
              <th className="px-3 py-3">Traveller</th>
              <th className="px-3 py-3">Stage · Status</th>
              <th className="px-3 py-3">Journey</th>
              <th className="px-3 py-3">Budget</th>
              <th className="px-3 py-3">Source</th>
              <th className="px-3 py-3">Owner</th>
              <th className="px-3 py-3">Next follow-up</th>
              <th className="px-3 py-3">Last activity</th>
            </tr>
          </thead>
          <tbody>
            {travellers.map((t) => {
              const selected = selectedIds.has(t.id);
              return (
                <tr
                  key={t.id}
                  className={`border-b border-[var(--crm-line)] last:border-0 ${
                    selected ? "bg-[var(--crm-soft)]" : "hover:bg-[#f8fafc]"
                  }`}
                >
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label={`Select ${t.name}`}
                      checked={selected}
                      onChange={() => onToggleOne(t.id)}
                      className="h-5 w-5 accent-[var(--crm-ocean)]"
                    />
                  </td>
                  <td className="px-3 py-3">
                    <Link
                      href={`/admin/crm/leads/${t.id}`}
                      className="font-semibold text-[var(--crm-ink)] hover:text-[var(--crm-accent)]"
                    >
                      {t.name}
                    </Link>
                    <div className="crm-muted text-[13px]">{formatPhoneDisplay(t.phoneE164)}</div>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`crm-chip h-[22px] min-h-0 ${stageChipClass(t.stage)}`}>
                      {stageLabel(t.stage)}
                    </span>{" "}
                    <span className="crm-muted">{t.status}</span>
                  </td>
                  <td className="crm-muted px-3 py-3">{journeySummary(t)}</td>
                  <td className="px-3 py-3">{t.budgetBand || "—"}</td>
                  <td className="crm-muted px-3 py-3">{t.leadSource || "—"}</td>
                  <td className="px-3 py-3">
                    <span
                      className="inline-grid h-7 w-7 place-items-center rounded-full bg-[var(--crm-soft)] text-xs font-bold"
                      title={t.ownerId}
                    >
                      {travellerInitials(t.ownerId || "?")}
                    </span>
                  </td>
                  <td className="px-3 py-3">{followUpChip(t)}</td>
                  <td className="crm-muted max-w-[220px] truncate px-3 py-3 text-[13px]">
                    {t.lastNote || "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="crm-muted flex flex-wrap items-center justify-between gap-2 border-t border-[var(--crm-line)] px-4 py-3 text-sm">
        <span>
          Showing {travellers.length} lead{travellers.length === 1 ? "" : "s"}
        </span>
      </div>
    </div>
  );
}
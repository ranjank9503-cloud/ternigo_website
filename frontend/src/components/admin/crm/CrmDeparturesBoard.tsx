"use client";

import CrmLogTripIssueDrawer from "@/components/admin/crm/CrmLogTripIssueDrawer";
import {
  fetchDeparturesBoard,
  patchTripIssue,
  type DeparturesBoardPayload,
  type DeparturesBoardRow,
  type TripIssueRecord,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useState, type ReactNode } from "react";

type BoardProps = {
  onRegisterLogIssue?: (open: () => void) => void;
};

function gateChipClass(tone: DeparturesBoardRow["gateTone"]) {
  if (tone === "ok") return "bg-[#e3f4f2] text-[var(--crm-success)]";
  if (tone === "danger") return "bg-[#fdecea] text-[var(--crm-danger)]";
  if (tone === "warn") return "bg-[#fff4e0] text-[#8a5300]";
  return "bg-[#f1f4f7] text-[var(--crm-muted)]";
}

function severityChip(severity: string) {
  if (severity === "safety") return "bg-[#fdecea] text-[var(--crm-danger)]";
  if (severity === "day_affected") return "bg-[#fff4e0] text-[#8a5300]";
  return "bg-[#f1f4f7] text-[var(--crm-muted)]";
}

function formatSlaHint(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

function hubHref(row: DeparturesBoardRow) {
  if (row.journeyId) return `/admin/crm/journeys/${row.journeyId}`;
  if (row.opId) return `/admin/crm/operations/${row.opId}`;
  return "/admin/crm/bookings";
}

function checkInChipClass(tone: "danger" | "ok" | "muted" | undefined) {
  if (tone === "danger") return "bg-[#fdecea] text-[var(--crm-danger)]";
  if (tone === "ok") return "bg-[#e3f4f2] text-[var(--crm-success)]";
  return "bg-[#f1f4f7] text-[var(--crm-muted)]";
}

function rowHighlight(tone: DeparturesBoardRow["gateTone"], openIssues: number) {
  if (openIssues > 0 || tone === "danger") return "bg-[#fdecea]";
  if (tone === "warn") return "bg-[#fff4e0]/60";
  return "";
}

export default function CrmDeparturesBoard({ onRegisterLogIssue }: BoardProps) {
  const [board, setBoard] = useState<DeparturesBoardPayload | null>(null);
  const [error, setError] = useState("");
  const [issueDrawer, setIssueDrawer] = useState(false);
  const [issuePreset, setIssuePreset] = useState<DeparturesBoardRow | null>(null);
  const [selectedIssue, setSelectedIssue] = useState<TripIssueRecord | null>(null);
  const [resolveBusy, setResolveBusy] = useState(false);
  const [resolutionDraft, setResolutionDraft] = useState("");

  const load = useCallback(() => {
    fetchDeparturesBoard()
      .then((data) => {
        setBoard(data);
        setSelectedIssue((prev) => {
          if (!prev) return data.featuredIssue;
          return data.openIssues.find((i) => i.id === prev.id) ?? data.featuredIssue;
        });
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openLogIssue = useCallback((row?: DeparturesBoardRow) => {
    setIssuePreset(row ?? null);
    setIssueDrawer(true);
  }, []);

  useEffect(() => {
    onRegisterLogIssue?.(() => openLogIssue());
  }, [onRegisterLogIssue, openLogIssue]);

  useEffect(() => {
    setResolutionDraft(selectedIssue?.resolution ?? "");
  }, [selectedIssue?.id, selectedIssue?.resolution]);

  async function markResolved() {
    if (!selectedIssue) return;
    const resolution = resolutionDraft.trim();
    if (!resolution) {
      setError("Add a resolution before marking resolved.");
      return;
    }
    setResolveBusy(true);
    try {
      const res = await patchTripIssue(selectedIssue.id, {
        status: "resolved",
        resolution,
      });
      setSelectedIssue(res.issue);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setResolveBusy(false);
    }
  }

  const kpis = board?.kpis;

  return (
    <div className="flex flex-col gap-5">
      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Departing in 14 days"
          value={kpis?.departingSoon ?? "—"}
          hint={`${kpis?.departingReady ?? 0} ready · ${kpis?.departingBlocked ?? 0} blocked`}
        />
        <Kpi
          label="Travelling now"
          value={kpis?.travellingNow ?? "—"}
          hint={
            kpis?.travellingCheckedInToday != null && kpis.travellingNow
              ? `${kpis.travellingCheckedInToday}/${kpis.travellingNow} checked in today`
              : "Daily portal check-ins"
          }
        />
        <Kpi
          label="Open issues"
          value={kpis?.openIssues ?? "—"}
          hint={
            kpis?.nextIssueSlaDueAt
              ? `response due ${formatSlaHint(kpis.nextIssueSlaDueAt)}`
              : "FM4 issue log"
          }
          danger={Boolean(kpis?.openIssues)}
        />
        <Kpi
          label="Back · feedback due"
          value={kpis?.feedbackDue ?? "—"}
          hint="Post-trip L7"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-5">
          <DeparturesTable
            title="Departing soon"
            headers={["Traveller", "Leaves", "Ready-to-travel gate", "Next touchpoint"]}
            rows={board?.departingSoon ?? []}
            rowClassName={(row) => rowHighlight(row.gateTone, row.openIssues)}
            renderCells={(row) => [
              <WhoCell key="who" row={row} />,
              <WhenCell key="when" row={row} />,
              <span
                key="gate"
                className={`inline-flex h-[26px] max-w-[240px] items-center truncate rounded-full px-2.5 text-xs font-semibold ${gateChipClass(row.gateTone)}`}
              >
                {row.gateTone === "ok" ? "✓ " : row.gateTone === "danger" ? "! " : row.gateTone === "warn" ? "◷ " : ""}
                {row.gateLabel}
              </span>,
              <span key="touch" className="max-w-[220px] whitespace-normal text-sm">
                {row.nextTouchpoint ?? "—"}
              </span>,
            ]}
          />
          <DeparturesTable
            title="Travelling now"
            headers={["Traveller", "Where today", "Check-in", "Returns"]}
            rows={board?.travellingNow ?? []}
            rowClassName={(row) => rowHighlight(row.gateTone, row.openIssues)}
            renderCells={(row) => [
              <WhoCell key="who" row={row} />,
              <span key="where" className="whitespace-normal">
                {row.whereToday ?? row.destinationLabel}
              </span>,
              <span
                key="check"
                className={`inline-flex h-[26px] items-center rounded-full px-2.5 text-xs font-semibold ${checkInChipClass(row.checkIn?.tone)}`}
              >
                {row.checkIn?.tone === "danger" ? "! " : row.checkIn?.tone === "ok" ? "✓ " : ""}
                {row.checkIn?.label ?? "Daily check-in"}
              </span>,
              <span key="returns">{row.returnDate ?? "—"}</span>,
            ]}
          />
          <DeparturesTable
            title="Back · feedback due"
            headers={["Traveller", "Status", "", ""]}
            rows={board?.postTrip ?? []}
            renderCells={(row) => [
              <WhoCell key="who" row={row} />,
              <span key="status">Returned</span>,
              <span key="hint" className="crm-muted text-sm">
                Feedback / close
              </span>,
              <Link key="link" href={hubHref(row)} className="font-semibold text-[var(--crm-accent)]">
                L7 →
              </Link>,
            ]}
          />
        </div>

        <IssueAside
          issue={selectedIssue}
          onSelect={(i) => setSelectedIssue(i)}
          issues={board?.openIssues ?? []}
          onResolve={markResolved}
          busy={resolveBusy}
          resolutionDraft={resolutionDraft}
          onResolutionChange={setResolutionDraft}
        />
      </div>

      <CrmLogTripIssueDrawer
        open={issueDrawer}
        onClose={() => setIssueDrawer(false)}
        onCreated={load}
        preset={issuePreset}
      />
    </div>
  );
}

function Kpi({
  label,
  value,
  hint,
  danger,
}: {
  label: string;
  value: number | string;
  hint: string;
  danger?: boolean;
}) {
  return (
    <div
      className={`crm-card flex flex-col gap-1 px-5 py-[18px] ${danger ? "border-[var(--crm-danger)]" : ""}`}
    >
      <span
        className={`text-sm font-semibold ${danger ? "text-[var(--crm-danger)]" : "crm-muted"}`}
      >
        {label}
      </span>
      <b className="font-display text-3xl leading-8">{value}</b>
      <span className="crm-muted text-sm">{hint}</span>
    </div>
  );
}

function WhoCell({ row }: { row: DeparturesBoardRow }) {
  const extra =
    row.travelers != null && row.travelers > 1 ? ` +${row.travelers - 1}` : "";
  return (
    <Fragment>
      <b>
        {row.contactName}
        {extra}
      </b>
      <div className="crm-muted text-[13px]">
        {row.destinationLabel} · {row.assignedOps || "—"}
      </div>
    </Fragment>
  );
}

function WhenCell({ row }: { row: DeparturesBoardRow }) {
  const t = row.daysUntilDeparture;
  return (
    <Fragment>
      {row.departureDate ?? "—"}
      {t != null ? <span className="crm-muted block text-xs">T-{t}</span> : null}
    </Fragment>
  );
}

function DeparturesTable({
  title,
  headers,
  rows,
  renderCells,
  rowClassName,
}: {
  title: string;
  headers: string[];
  rows: DeparturesBoardRow[];
  renderCells: (row: DeparturesBoardRow) => ReactNode[];
  rowClassName?: (row: DeparturesBoardRow) => string;
}) {
  return (
    <section className="crm-card overflow-hidden">
      <div className="px-5 pt-4 pb-1.5">
        <h2 className="font-display m-0 text-lg font-bold">{title}</h2>
      </div>
      {rows.length === 0 ? (
        <p className="crm-muted px-5 py-6 text-sm">Nothing in this section.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--crm-line)]">
                {headers.map((h) => (
                  <th key={h} className="crm-muted px-5 py-2 text-xs font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.opId}
                  className={`border-b border-[var(--crm-line)] last:border-0 ${rowClassName?.(row) ?? ""}`}
                >
                  {renderCells(row).map((cell, i) => (
                    <td key={`${row.opId}-c${i}`} className="px-5 py-3">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function IssueAside({
  issue,
  issues,
  onSelect,
  onResolve,
  busy,
  resolutionDraft,
  onResolutionChange,
}: {
  issue: TripIssueRecord | null;
  issues: TripIssueRecord[];
  onSelect: (i: TripIssueRecord) => void;
  onResolve: () => void;
  busy: boolean;
  resolutionDraft: string;
  onResolutionChange: (v: string) => void;
}) {
  if (!issue) {
    return (
      <aside className="crm-card p-5">
        <p className="crm-muted m-0 text-sm">No open on-trip issues. Log one with FM4.</p>
      </aside>
    );
  }
  return (
    <aside
      className={`crm-card flex flex-col gap-3 p-5 ${issue.severity === "safety" || issue.status === "open" ? "border-2 border-[var(--crm-danger)]" : ""}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`inline-flex h-[26px] items-center rounded-full px-2.5 text-xs font-semibold ${severityChip(issue.severity)}`}>
          Issue · {issue.severity.replace(/_/g, " ")}
        </span>
        <span className="crm-muted text-xs">#{issue.issueNumber}</span>
      </div>
      {issues.length > 1 ? (
        <select
          className="crm-input text-sm"
          value={issue.id}
          onChange={(e) => {
            const next = issues.find((i) => i.id === e.target.value);
            if (next) onSelect(next);
          }}
        >
          {issues.map((i) => (
            <option key={i.id} value={i.id}>
              {i.issueNumber} · {i.title.slice(0, 40)}
            </option>
          ))}
        </select>
      ) : null}
      <h2 className="font-display m-0 text-lg font-bold">{issue.title}</h2>
      <p className="crm-muted m-0 text-sm">
        {issue.travellerName} · {issue.destinationLabel} · {issue.reportedVia}
      </p>
      <div className="flex flex-wrap gap-1">
        {["open", "in_progress", "resolved", "closed"].map((s) => (
          <span
            key={s}
            className={`inline-flex h-[26px] items-center rounded-full px-2 text-xs font-semibold ${
              issue.status === s ? "bg-[var(--crm-ink)] text-white" : "bg-[#f1f4f7] text-[var(--crm-muted)]"
            }`}
          >
            {s.replace(/_/g, " ")}
          </span>
        ))}
      </div>
      <div className="max-h-44 overflow-y-auto text-sm">
        {(issue.timeline ?? []).map((t, idx) => (
          <div key={`${t.at}-${idx}`} className="flex gap-3 border-b border-[var(--crm-line)] py-2">
            <span className="crm-muted w-11 shrink-0 text-xs tabular-nums">{t.time ?? ""}</span>
            <span className="min-w-0 flex-1">{t.note}</span>
          </div>
        ))}
      </div>
      <div>
        <span className="text-sm font-semibold">Resolution</span>
        {issue.status === "resolved" || issue.status === "closed" ? (
          <p className="crm-muted m-0 mt-1 text-sm">{issue.resolution || "—"}</p>
        ) : (
          <textarea
            className="crm-input mt-2 min-h-[72px] w-full text-sm"
            placeholder="Moved to sea view at 15:00 + dinner credit"
            value={resolutionDraft}
            onChange={(e) => onResolutionChange(e.target.value)}
          />
        )}
      </div>
      {issue.slaDueAt ? (
        <p className="crm-muted m-0 text-xs">
          Response SLA {issue.slaMet ? "✓ met" : "due"}{" "}
          {new Date(issue.slaDueAt).toLocaleString("en-IN")}
          {issue.ownerId ? ` · owner ${issue.ownerId}` : ""}
        </p>
      ) : null}
      <p className="crm-muted m-0 text-xs">
        Traveller confirmation closes the issue after 24 h when resolved (FM4).
      </p>
      {issue.status !== "resolved" && issue.status !== "closed" ? (
        <button type="button" className="crm-btn-secondary text-sm" disabled={busy} onClick={onResolve}>
          Mark resolved
        </button>
      ) : null}
      {issue.journeyId ? (
        <Link
          href={`/admin/crm/journeys/${issue.journeyId}`}
          className="text-sm font-semibold text-[var(--crm-accent)]"
        >
          Journey hub →
        </Link>
      ) : null}
    </aside>
  );
}
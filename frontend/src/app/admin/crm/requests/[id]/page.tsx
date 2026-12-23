"use client";

import { CrmDetailSkeleton } from "@/components/admin/crm/fm0/CrmLoading";
import CrmPage from "@/components/admin/crm/CrmPage";
import {
  fetchCrmAgents,
  fetchDealDetail,
  logDealCommunication,
  patchDeal,
  transitionDeal,
  type CrmAgentOption,
  type DealDetail,
} from "@/lib/adminCrmApi";
import {
  DEAL_STATUS_LABELS,
  LOSS_REASON_LABELS,
  dealSlaIndicators,
  dealStatusBadgeClass,
} from "@/lib/dealWorkflow";
import {
  LEAD_COMBO_LABELS,
  LEAD_TIER_LABELS,
  leadTierBadgeClass,
} from "@/lib/leadScore";
import LeadScoreTooltip from "@/components/admin/crm/LeadScoreTooltip";
import { selectedItinerarySummary } from "@/lib/dealItinerary";
import { attributionDetailRows, resolveLeadAttribution } from "@/lib/leadAttribution";
import { dealTripSelectionRows, showPlannerTripSection } from "@/lib/dealTripContext";
import DealCommercialPanel from "@/components/admin/crm/DealCommercialPanel";
import DealItineraryOptionsSection from "@/components/admin/crm/DealItineraryOptionsSection";
import DealLeadDetailsEditor from "@/components/admin/crm/DealLeadDetailsEditor";
import CrmDispositionDrawer from "@/components/admin/crm/CrmDispositionDrawer";
import {
  fetchTravellerForDeal,
  type CrmTravellerRecord,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function toDatetimeLocalValue(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function defaultFollowUpLocal(hoursAhead = 2) {
  const d = new Date(Date.now() + hoursAhead * 60 * 60 * 1000);
  return toDatetimeLocalValue(d.toISOString());
}

export default function CrmDealDetailPage() {
  const params = useParams();
  const id = String(params.id ?? "");

  const [detail, setDetail] = useState<DealDetail | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [toStatus, setToStatus] = useState("");
  const [transitionNote, setTransitionNote] = useState("");
  const [nextFollowUpLocal, setNextFollowUpLocal] = useState(defaultFollowUpLocal);
  const [wakeUpLocal, setWakeUpLocal] = useState("");
  const [snoozeNote, setSnoozeNote] = useState("");
  const [lossReason, setLossReason] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [crmAgents, setCrmAgents] = useState<CrmAgentOption[]>([]);
  const [assignmentSaved, setAssignmentSaved] = useState("");

  const [commChannel, setCommChannel] = useState("whatsapp");
  const [commNote, setCommNote] = useState("");
  const [transitionChannel, setTransitionChannel] = useState("call");
  const [transitionOutcome, setTransitionOutcome] = useState("connected");
  const [traveller, setTraveller] = useState<CrmTravellerRecord | null>(null);
  const [dispositionOpen, setDispositionOpen] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    setLoading(true);
    setError("");
    Promise.all([
      fetchDealDetail(id).then((data) => {
        setDetail(data);
        setAssignedTo(data.deal.assignedTo);
        setNextFollowUpLocal(
          toDatetimeLocalValue(data.deal.nextFollowUpAt) || defaultFollowUpLocal(),
        );
      }),
      fetchTravellerForDeal(id).then(setTraveller).catch(() => setTraveller(null)),
    ])
      .catch((err) => {
        setDetail(null);
        setError(err instanceof Error ? err.message : "Failed to load.");
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    fetchCrmAgents()
      .then(setCrmAgents)
      .catch(() => setCrmAgents([]));
  }, []);

  useEffect(() => {
    if (!assignmentSaved) return;
    const timer = window.setTimeout(() => setAssignmentSaved(""), 6000);
    return () => window.clearTimeout(timer);
  }, [assignmentSaved]);

  const needsFollowUp = useMemo(() => {
    if (!toStatus) return false;
    return !["CLOSED_WON", "CLOSED_LOST", "ON_HOLD"].includes(toStatus);
  }, [toStatus]);

  const needsOnHold = toStatus === "ON_HOLD";
  const needsLoss = toStatus === "CLOSED_LOST";

  async function onSaveAssignment() {
    const agent = crmAgents.find((a) => a.id === assignedTo);
    const assigneeChanging =
      assignedTo && assignedTo !== (detail?.deal?.assignedTo ?? "");
    if (assigneeChanging && agent?.atCapacity) {
      const maxLabel =
        agent.maxActiveLeads != null ? String(agent.maxActiveLeads) : "∞";
      const ok = window.confirm(
        `${agent.displayName} is at or over capacity (${agent.activeLoad ?? "?"}/${maxLabel}). Assign this lead anyway?`,
      );
      if (!ok) return;
    }

    setBusy(true);
    setError("");
    setAssignmentSaved("");
    try {
      const result = await patchDeal(id, { assignedTo });
      const savedAgent = crmAgents.find((a) => a.id === assignedTo);
      const label = savedAgent?.displayName?.trim() || assignedTo;
      const capacityNote =
        result.warnings?.includes("agent_over_capacity")
          ? " (over capacity — saved anyway.)"
          : "";
      setAssignmentSaved(
        assignedTo
          ? `Assignment saved — ${label} (${assignedTo}).${capacityNote}`
          : "Assignment saved — deal is now unassigned.",
      );
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save assignment.");
    } finally {
      setBusy(false);
    }
  }

  async function onTransition() {
    if (!toStatus) return;
    setBusy(true);
    setError("");
    try {
      const payload: {
        toStatus: string;
        message?: string;
        nextFollowUpAt?: string;
        wakeUpDate?: string;
        snoozeNote?: string;
        lossReason?: string;
        disposition?: { channel: string; outcome: string; note?: string };
      } = {
        toStatus,
        message: transitionNote.trim() || undefined,
        disposition: {
          channel: transitionChannel,
          outcome: transitionOutcome,
          note: transitionNote.trim() || undefined,
        },
      };

      if (needsFollowUp) {
        payload.nextFollowUpAt = new Date(nextFollowUpLocal).toISOString();
      }
      if (needsOnHold) {
        payload.wakeUpDate = new Date(wakeUpLocal).toISOString();
        payload.snoozeNote = snoozeNote.trim();
      }
      if (needsLoss) {
        payload.lossReason = lossReason;
      }

      const next = await transitionDeal(id, payload);
      setDetail(next);
      setToStatus("");
      setTransitionNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transition failed.");
    } finally {
      setBusy(false);
    }
  }

  async function onLogCommunication() {
    if (!commNote.trim()) return;
    setBusy(true);
    setError("");
    try {
      const result = await logDealCommunication(id, {
        channel: commChannel,
        direction: "outbound",
        note: commNote.trim(),
        nextFollowUpAt: nextFollowUpLocal
          ? new Date(nextFollowUpLocal).toISOString()
          : undefined,
      });
      setDetail(result);
      setCommNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log.");
    } finally {
      setBusy(false);
    }
  }

  async function onAcceptLead() {
    setBusy(true);
    setError("");
    try {
      const next = await transitionDeal(id, {
        toStatus: "DISCOVERY_PENDING",
        nextFollowUpAt: new Date(defaultFollowUpLocal(1)).toISOString(),
        message: "Lead accepted into queue.",
        disposition: { channel: "call", outcome: "connected", note: "Lead accepted into queue." },
      });
      setDetail(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not accept lead.");
    } finally {
      setBusy(false);
    }
  }

  const deal = detail?.deal;
  const selectedItinerary = deal ? selectedItinerarySummary(deal) : null;
  const tripSelections = deal ? dealTripSelectionRows(deal) : [];
  const showTripPanel = deal ? showPlannerTripSection(deal) : false;
  const canTransition =
    Boolean(toStatus) &&
    transitionChannel &&
    transitionOutcome &&
    (!needsLoss || lossReason) &&
    (!needsOnHold || (snoozeNote && wakeUpLocal)) &&
    (!needsFollowUp || nextFollowUpLocal);

  return (
    <CrmPage title={deal ? `DEAL-${String(deal.dealNumber).padStart(4, "0")}` : "Deal"}>
      <CrmDispositionDrawer
        traveller={traveller}
        open={dispositionOpen}
        onClose={() => setDispositionOpen(false)}
        onSaved={() => {
          load();
          fetchTravellerForDeal(id)
            .then(setTraveller)
            .catch(() => setTraveller(null));
        }}
      />
      <p className="-mt-4 mb-6 flex flex-wrap gap-4">
        <Link href="/admin/crm/requests" className="text-sm font-semibold text-sky-600 hover:underline">
          ← All deals
        </Link>
        <Link href="/admin/crm/leads" className="text-sm font-semibold text-sky-600 hover:underline">
          Traveller leads
        </Link>
        {traveller ? (
          <Link
            href={`/admin/crm/leads/${traveller.id}`}
            className="text-sm font-semibold text-emerald-700 hover:underline"
          >
            Open traveller profile
          </Link>
        ) : null}
        <Link href="/admin/crm/tasks" className="text-sm font-semibold text-sky-600 hover:underline">
          Today&apos;s tasks
        </Link>
      </p>

      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}

      {loading ? (
        <CrmDetailSkeleton />
      ) : !deal ? (
        <p className="text-slate-500">Deal not found.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">{deal.contactName}</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {deal.contactPhone}
                    {deal.contactEmail ? ` · ${deal.contactEmail}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${dealStatusBadgeClass(deal.status)}`}
                  >
                    {DEAL_STATUS_LABELS[deal.status] ?? deal.status}
                  </span>
                  <DealLeadDetailsEditor deal={deal} onSaved={load} />
                  {traveller ? (
                    <button
                      type="button"
                      className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white"
                      onClick={() => setDispositionOpen(true)}
                    >
                      Log outcome
                    </button>
                  ) : null}
                  {dealSlaIndicators(deal).map((tag) => (
                    <span
                      key={tag.key}
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${tag.className}`}
                    >
                      {tag.label}
                    </span>
                  ))}
                  {deal.leadScoreFinal != null ? (
                    <LeadScoreTooltip deal={deal} storedFinal={deal.leadScoreFinal} placement="below">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold underline decoration-dotted decoration-current/40 ${leadTierBadgeClass(deal.leadTier ?? "")}`}
                      >
                        {LEAD_TIER_LABELS[deal.leadTier ?? ""] ?? deal.leadTier ?? "Scored"}{" "}
                        · {deal.leadScoreFinal}
                      </span>
                    </LeadScoreTooltip>
                  ) : null}
                </div>
              </div>

              <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                {attributionDetailRows(resolveLeadAttribution(deal)).map((row) => (
                  <div
                    key={row.label}
                    className={row.label === "Landing page" || row.label === "Referrer" ? "sm:col-span-2" : undefined}
                  >
                    <dt className="text-slate-500">{row.label}</dt>
                    <dd className="font-medium break-all text-slate-800">{row.value}</dd>
                  </div>
                ))}
                <div>
                  <dt className="text-slate-500">Destination</dt>
                  <dd className="font-medium">{deal.destinationLabel || "—"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Travel style</dt>
                  <dd className="font-medium">{deal.travelStyle || "—"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Duration</dt>
                  <dd className="font-medium">{deal.duration || "—"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Travelers</dt>
                  <dd className="font-medium">{deal.travelers ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Departure</dt>
                  <dd className="font-medium">{deal.departureDate || "—"}</dd>
                </div>
                {deal.notes?.trim() ? (
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500">Notes</dt>
                    <dd className="font-medium whitespace-pre-wrap text-slate-800">{deal.notes}</dd>
                  </div>
                ) : null}
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">Primary itinerary</dt>
                  <dd className="font-medium">
                    {selectedItinerary ? (
                      deal.selectedPackageSlug ? (
                        <Link
                          href={`/admin/itineraries/${encodeURIComponent(deal.selectedPackageSlug)}`}
                          className="text-sky-600 hover:underline"
                        >
                          {selectedItinerary}
                        </Link>
                      ) : (
                        selectedItinerary
                      )
                    ) : (
                      "—"
                    )}
                    {(detail?.itineraryOptions?.length ?? 0) > 1 ? (
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        ({detail!.itineraryOptions!.length} options on this request)
                      </span>
                    ) : null}
                  </dd>
                </div>
                {deal.leadScoreFinal != null ? (
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500">Lead score</dt>
                    <dd className="font-medium text-slate-800">
                      <LeadScoreTooltip deal={deal} storedFinal={deal.leadScoreFinal} placement="below">
                        <span className="cursor-help underline decoration-dotted decoration-slate-400">
                          {deal.leadScoreFinal}
                          {deal.leadScoreBase != null && deal.leadScoreBase !== deal.leadScoreFinal
                            ? ` (base ${deal.leadScoreBase})`
                            : ""}
                          {" · "}
                          {LEAD_TIER_LABELS[deal.leadTier ?? ""] ?? deal.leadTier ?? "—"}
                          {deal.leadComboFlag
                            ? ` · ${LEAD_COMBO_LABELS[deal.leadComboFlag] ?? deal.leadComboFlag}`
                            : ""}
                          {deal.leadSla ? ` · SLA ${deal.leadSla.replace(/_/g, " ").toLowerCase()}` : ""}
                        </span>
                      </LeadScoreTooltip>
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-slate-500">First contact</dt>
                  <dd>{deal.firstContactMadeAt ? formatWhen(deal.firstContactMadeAt) : "Not logged"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">SLA breaches</dt>
                  <dd>{deal.slaBreachCount}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Next follow-up</dt>
                  <dd>
                    {deal.nextFollowUpAt ? formatWhen(deal.nextFollowUpAt) : "—"}
                  </dd>
                </div>
                {deal.wakeUpDate ? (
                  <div>
                    <dt className="text-slate-500">Wake up (on hold)</dt>
                    <dd>{formatWhen(deal.wakeUpDate)}</dd>
                  </div>
                ) : null}
              </dl>
            </section>

            {detail ? (
              <DealItineraryOptionsSection
                detail={detail}
                onUpdated={(next) => setDetail(next)}
              />
            ) : null}

            {detail ? (
              <DealCommercialPanel
                detail={detail}
                onUpdated={(next) => setDetail(next)}
              />
            ) : null}

            {showTripPanel ? (
              <section className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="text-lg font-semibold text-slate-900">
                  {deal.tripContext?.source === "planner" ? "AI planner selections" : "Trip selections"}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  What the traveller chose in the planner and shared at enquiry time.
                </p>
                {tripSelections.length > 0 ? (
                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    {tripSelections.map((row) => (
                      <div
                        key={row.label}
                        className={row.label === "Planner chat" || row.label === "Customer notes" ? "sm:col-span-2" : undefined}
                      >
                        <dt className="text-slate-500">{row.label}</dt>
                        <dd className="font-medium whitespace-pre-wrap text-slate-800">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : deal.notes?.trim() ? (
                  <p className="mt-4 whitespace-pre-wrap text-sm text-slate-700">{deal.notes}</p>
                ) : (
                  <p className="mt-4 text-sm text-slate-500">No trip details recorded.</p>
                )}
              </section>
            ) : null}

            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-lg font-semibold text-slate-900">Communications</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                <select
                  value={commChannel}
                  onChange={(e) => setCommChannel(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2 py-1 text-sm"
                >
                  <option value="call">Call</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="email">Email</option>
                </select>
                <input
                  value={commNote}
                  onChange={(e) => setCommNote(e.target.value)}
                  placeholder="Log outbound touchpoint…"
                  className="min-w-[200px] flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={busy || !commNote.trim()}
                  onClick={onLogCommunication}
                  className="rounded-lg bg-slate-800 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  Log
                </button>
              </div>
              <ul className="mt-4 space-y-2 text-sm">
                {(detail?.communications ?? []).map((c) => (
                  <li key={c.id} className="rounded-lg bg-slate-50 px-3 py-2">
                    <span className="text-xs text-slate-500">{formatWhen(c.createdAt)}</span>
                    <p className="font-medium capitalize">{c.channel} · {c.direction}</p>
                    <p className="text-slate-600">{c.note}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-lg font-semibold text-slate-900">Activity</h3>
              <ol className="mt-4 space-y-3">
                {(detail?.events ?? []).map((event) => (
                  <li key={event.id} className="border-l-2 border-slate-200 pl-4 text-sm">
                    <p className="text-xs text-slate-500">{formatWhen(event.createdAt)}</p>
                    <p className="font-medium">
                      {event.eventType === "assignment_changed"
                        ? "Assignment"
                        : event.eventType}
                      {event.fromStatus && event.toStatus
                        ? ` · ${DEAL_STATUS_LABELS[event.fromStatus] ?? event.fromStatus} → ${DEAL_STATUS_LABELS[event.toStatus] ?? event.toStatus}`
                        : null}
                    </p>
                    {event.message ? <p className="text-slate-600">{event.message}</p> : null}
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <aside className="space-y-4">
            {deal.status === "NEW_INGESTED" ? (
              <section className="rounded-xl border border-teal-200 bg-teal-50 p-4">
                <h3 className="text-sm font-semibold text-teal-900">Accept lead</h3>
                <p className="mt-1 text-xs text-teal-800">
                  Moves to Discovery pending with a scheduled follow-up.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onAcceptLead}
                  className="mt-3 w-full rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white"
                >
                  Accept into queue
                </button>
              </section>
            ) : null}

            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-900">Assignment</h3>
              <p className="mt-1 text-xs text-slate-500">
                Uses admin usernames. New leads auto-assign per Team &amp; access → CRM agent settings.
              </p>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">Unassigned</option>
                {assignedTo &&
                !crmAgents.some((a) => a.id === assignedTo) &&
                !crmAgents.some((a) => a.isTeamLead && a.id === assignedTo) ? (
                  <option value={assignedTo}>{assignedTo} (current)</option>
                ) : null}
                {crmAgents
                  .filter((a) => !a.isTeamLead)
                  .map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.displayName} ({agent.id})
                      {agent.activeLoad != null
                        ? ` · ${agent.activeLoad}/${agent.maxActiveLeads ?? "∞"}`
                        : ""}
                      {agent.atCapacity ? " · at capacity" : ""}
                    </option>
                  ))}
                {crmAgents
                  .filter((a) => a.isTeamLead)
                  .map((agent) => (
                    <option key={agent.id} value={agent.id}>
                      {agent.displayName} · team lead
                    </option>
                  ))}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={onSaveAssignment}
                className="mt-2 w-full rounded-lg bg-slate-800 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {busy ? "Saving…" : "Save"}
              </button>
              {assignmentSaved ? (
                <p
                  className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800"
                  role="status"
                  aria-live="polite"
                >
                  {assignmentSaved}
                </p>
              ) : null}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-900">Change stage</h3>
              {(detail?.allowedTransitions ?? []).length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">Deal is closed.</p>
              ) : (
                <>
                  <select
                    value={toStatus}
                    onChange={(e) => setToStatus(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="">Select next stage…</option>
                    {detail?.allowedTransitions.map((s) => (
                      <option key={s} value={s}>
                        {DEAL_STATUS_LABELS[s] ?? s}
                      </option>
                    ))}
                  </select>

                  {needsFollowUp ? (
                    <label className="mt-3 block text-xs font-medium text-slate-600">
                      Next follow-up (required)
                      <input
                        type="datetime-local"
                        value={nextFollowUpLocal}
                        onChange={(e) => setNextFollowUpLocal(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      />
                    </label>
                  ) : null}

                  {needsOnHold ? (
                    <div className="mt-3 space-y-2">
                      <input
                        type="datetime-local"
                        value={wakeUpLocal}
                        onChange={(e) => setWakeUpLocal(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      />
                      <textarea
                        value={snoozeNote}
                        onChange={(e) => setSnoozeNote(e.target.value)}
                        placeholder="Snooze note (required)"
                        rows={2}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                  ) : null}

                  {needsLoss ? (
                    <select
                      value={lossReason}
                      onChange={(e) => setLossReason(e.target.value)}
                      className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    >
                      <option value="">Loss reason…</option>
                      {Object.entries(LOSS_REASON_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  ) : null}

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <label className="text-xs font-medium text-slate-600">
                      Channel
                      <select
                        value={transitionChannel}
                        onChange={(e) => setTransitionChannel(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                      >
                        <option value="call">Call</option>
                        <option value="whatsapp">WhatsApp</option>
                        <option value="email">Email</option>
                        <option value="meeting">Meeting</option>
                      </select>
                    </label>
                    <label className="text-xs font-medium text-slate-600">
                      Outcome
                      <select
                        value={transitionOutcome}
                        onChange={(e) => setTransitionOutcome(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm"
                      >
                        <option value="connected">Connected</option>
                        <option value="no_answer">No answer</option>
                        <option value="busy">Busy</option>
                        <option value="asked_to_call_back">Call back later</option>
                      </select>
                    </label>
                  </div>

                  <textarea
                    value={transitionNote}
                    onChange={(e) => setTransitionNote(e.target.value)}
                    placeholder="Disposition note (optional)"
                    rows={2}
                    className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />

                  <button
                    type="button"
                    disabled={busy || !canTransition}
                    onClick={onTransition}
                    className="mt-3 w-full rounded-lg bg-ocean px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    Save stage
                  </button>
                  {!canTransition && toStatus ? (
                    <p className="mt-2 text-xs text-amber-700">
                      Add disposition channel/outcome plus any required follow-up, snooze, or loss fields.
                    </p>
                  ) : null}
                </>
              )}
            </section>
          </aside>
        </div>
      )}
    </CrmPage>
  );
}

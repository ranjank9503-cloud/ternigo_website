"use client";

import { CrmDetailSkeleton } from "@/components/admin/crm/fm0/CrmLoading";
import CrmPage from "@/components/admin/crm/CrmPage";
import {
  fetchJourneyByDealId,
  fetchTripOperationDetail,
  transitionTripOperation,
  type CrmJourneyRecord,
} from "@/lib/adminCrmApi";
import {
  TRIP_OPERATION_STATUS_LABELS,
  tripOpStatusBadgeClass,
} from "@/lib/tripOperationWorkflow";
import OpsManagementPanel from "@/components/admin/crm/OpsManagementPanel";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export default function CrmTripOperationDetailPage() {
  const params = useParams();
  const id = String(params.id ?? "");
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof fetchTripOperationDetail>> | null>(
    null,
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toStatus, setToStatus] = useState("");
  const [note, setNote] = useState("");
  const [journey, setJourney] = useState<CrmJourneyRecord | null>(null);

  const load = useCallback(() => {
    if (!id) return;
    setLoading(true);
    fetchTripOperationDetail(id)
      .then(setDetail)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const op = detail?.tripOperation;

  useEffect(() => {
    if (!op?.dealId) {
      setJourney(null);
      return;
    }
    fetchJourneyByDealId(op.dealId).then(setJourney).catch(() => setJourney(null));
  }, [op?.dealId]);

  async function onTransition() {
    if (!toStatus) return;
    setBusy(true);
    setError("");
    try {
      const next = await transitionTripOperation(id, { toStatus, message: note.trim() || undefined });
      setDetail(next);
      setToStatus("");
      setNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <CrmPage title={op ? `TRIP-${String(op.opNumber).padStart(4, "0")}` : "Trip operation"}>
      <p className="-mt-4 mb-6">
        <Link href="/admin/crm/operations" className="text-sm font-semibold text-sky-600 hover:underline">
          ← All trips
        </Link>
        {op ? (
          <>
            {" · "}
            <Link
              href={`/admin/crm/requests/${op.dealId}`}
              className="text-sm font-semibold text-sky-600 hover:underline"
            >
              Sales deal
            </Link>
            {journey ? (
              <>
                {" · "}
                <Link
                  href={`/admin/crm/journeys/${journey.id}`}
                  className="text-sm font-semibold text-sky-600 hover:underline"
                >
                  Journey hub ({journey.journeyNumber})
                </Link>
              </>
            ) : null}
          </>
        ) : null}
      </p>

      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}

      {loading ? (
        <CrmDetailSkeleton />
      ) : !op ? (
        <p className="text-slate-500">Trip operation not found.</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-semibold">{op.contactName}</h3>
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${tripOpStatusBadgeClass(op.status)}`}
                >
                  {TRIP_OPERATION_STATUS_LABELS[op.status] ?? op.status}
                </span>
              </div>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-slate-500">Destination</dt>
                  <dd className="font-medium">{op.destinationLabel || "—"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Departure</dt>
                  <dd>{op.departureDate ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Travellers</dt>
                  <dd>{op.travelers ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Ops owner</dt>
                  <dd>{op.assignedOps || "Unassigned"}</dd>
                </div>
              </dl>
              {op.handoverNotes ? (
                <p className="mt-4 text-sm text-slate-600">
                  <span className="font-medium">Handover:</span> {op.handoverNotes}
                </p>
              ) : null}
              {op.bookingId ? (
                <p className="mt-3 text-sm">
                  <Link href={`/admin/bookings/${op.bookingId}`} className="text-sky-600 hover:underline">
                    Open booking itinerary
                  </Link>
                </p>
              ) : null}
            </section>

            {detail?.ops ? (
              <OpsManagementPanel
                tripOperationId={id}
                ops={detail.ops}
                onRefresh={setDetail}
              />
            ) : null}

            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-lg font-semibold text-slate-900">Activity</h3>
              <ol className="mt-4 space-y-3">
                {(detail?.events ?? []).map((event) => (
                  <li key={event.id} className="border-l-2 border-slate-200 pl-4 text-sm">
                    <p className="text-xs text-slate-500">{formatWhen(event.createdAt)}</p>
                    <p className="font-medium">{event.eventType}</p>
                    {event.message ? <p className="text-slate-600">{event.message}</p> : null}
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <aside className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-sm font-semibold text-slate-900">Advance stage</h3>
            {(detail?.allowedTransitions ?? []).length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">Trip is closed.</p>
            ) : (
              <>
                <select
                  value={toStatus}
                  onChange={(e) => setToStatus(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="">Next stage…</option>
                  {detail?.allowedTransitions.map((s) => (
                    <option key={s} value={s}>
                      {TRIP_OPERATION_STATUS_LABELS[s] ?? s}
                    </option>
                  ))}
                </select>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Note (optional)"
                  rows={2}
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={busy || !toStatus}
                  onClick={() => void onTransition()}
                  className="mt-3 w-full rounded-lg bg-ocean px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Save
                </button>
              </>
            )}
          </aside>
        </div>
      )}
    </CrmPage>
  );
}

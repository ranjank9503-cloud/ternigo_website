"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import { bookingStatusChip } from "@/lib/crm/bookingsLabels";
import { fetchTripOperations, type TripOperationRecord } from "@/lib/adminCrmApi";
import { TRIP_OPERATION_STATUS_LABELS } from "@/lib/tripOperationWorkflow";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function CrmTripOperationsPage() {
  const [ops, setOps] = useState<TripOperationRecord[]>([]);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  useEffect(() => {
    fetchTripOperations(statusFilter || undefined)
      .then(setOps)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [statusFilter]);

  return (
    <CrmPage
      title="Trip operations"
      description="Fulfillment pipeline (C1–C7). Traveller-facing bookings view groups the same trips by journey status."
      actions={
        <Link href="/admin/crm/bookings" className="crm-btn-quiet text-sm">
          Bookings view
        </Link>
      }
    >
      {error ? <p className="mb-4 text-sm text-[var(--crm-danger)]">{error}</p> : null}

      <select
        value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value)}
        className="mb-4 h-11 rounded-xl border border-[var(--crm-line-strong)] bg-white px-3 text-sm"
      >
        <option value="">All stages</option>
        {Object.entries(TRIP_OPERATION_STATUS_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>

      <div className="crm-card overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-[var(--crm-line)] text-[var(--crm-ink-muted)]">
            <tr>
              <th className="px-5 py-3 font-semibold">Trip</th>
              <th className="px-3 py-3 font-semibold">Traveler</th>
              <th className="px-3 py-3 font-semibold">Destination</th>
              <th className="px-3 py-3 font-semibold">Stage</th>
              <th className="px-3 py-3 font-semibold">Departure</th>
            </tr>
          </thead>
          <tbody>
            {ops.length === 0 ? (
              <tr>
                <td colSpan={5} className="crm-muted px-5 py-10">
                  No trip operations yet. Close a deal as won to create handover.
                </td>
              </tr>
            ) : (
              ops.map((row) => {
                const chip = bookingStatusChip(row.status);
                return (
                  <tr key={row.id} className="border-b border-[var(--crm-line)] last:border-0 hover:bg-[#f8fafc]">
                    <td className="px-5 py-3 whitespace-nowrap">
                      <Link
                        href={`/admin/crm/operations/${row.id}`}
                        className="font-semibold text-[var(--crm-accent)]"
                      >
                        TRIP-{String(row.opNumber).padStart(4, "0")}
                      </Link>
                    </td>
                    <td className="px-3 py-3">{row.contactName || "—"}</td>
                    <td className="crm-muted px-3 py-3">{row.destinationLabel || "—"}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${chip.className}`}
                      >
                        {chip.label}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">{row.departureDate ?? "—"}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </CrmPage>
  );
}
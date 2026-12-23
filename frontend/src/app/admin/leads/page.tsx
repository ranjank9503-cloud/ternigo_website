"use client";

import AdminShell from "@/components/admin/AdminShell";
import {
  customerItineraryShareUrl,
  fetchAdminBookings,
  fetchAdminInquiries,
  finalizeAdminBookingShare,
  updateAdminBookingStatus,
  type AdminBookingRecord,
  type JourneyInquiryRecord,
} from "@/lib/adminApi";
import Link from "next/link";
import { useEffect, useState } from "react";

const BOOKING_STATUSES = ["pending", "contacted", "confirmed", "cancelled"];

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function AdminLeadsPage() {
  const [inquiries, setInquiries] = useState<JourneyInquiryRecord[]>([]);
  const [bookings, setBookings] = useState<AdminBookingRecord[]>([]);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchAdminInquiries(), fetchAdminBookings()])
      .then(([inq, book]) => {
        setInquiries(inq);
        setBookings(book);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  async function onStatusChange(id: string, status: string) {
    try {
      const updated = await updateAdminBookingStatus(id, status);
      setBookings((prev) => prev.map((b) => (b.id === id ? updated : b)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update status.");
    }
  }

  async function onCopyCustomerLink(booking: AdminBookingRecord) {
    try {
      let record = booking;
      if (!record.finalizedAt) {
        record = await finalizeAdminBookingShare(booking.id);
        setBookings((prev) => prev.map((b) => (b.id === booking.id ? record : b)));
      }
      if (!record.shareToken) {
        throw new Error("No share link for this booking.");
      }
      await navigator.clipboard.writeText(customerItineraryShareUrl(record.shareToken));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not copy link.");
    }
  }

  return (
    <AdminShell>
      <div className="mx-auto max-w-6xl">
        <h2 className="text-2xl font-bold text-ocean">Leads & requests</h2>
        <p className="mt-1 text-slate-600">
          Homepage trip-plan inquiries and full booking requests with itineraries.
        </p>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

        <section className="mt-8">
          <h3 className="text-lg font-semibold text-ocean">Trip plan inquiries</h3>
          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium">Contact</th>
                  <th className="px-4 py-3 font-medium">Package</th>
                  <th className="px-4 py-3 font-medium">Style</th>
                  <th className="px-4 py-3 font-medium">Duration</th>
                </tr>
              </thead>
              <tbody>
                {inquiries.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-slate-500">No inquiries yet.</td>
                  </tr>
                )}
                {inquiries.map((row) => (
                  <tr key={row.id} className="border-b border-slate-100">
                    <td className="px-4 py-3 whitespace-nowrap">{formatWhen(row.createdAt)}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ocean">{row.fullName || "—"}</p>
                      {row.email && (
                        <p className="text-slate-600">
                          <a className="text-sky-blue hover:underline" href={`mailto:${row.email}`}>
                            {row.email}
                          </a>
                        </p>
                      )}
                      {row.phone && <p className="text-slate-600">{row.phone}</p>}
                      {row.notes && (
                        <p className="mt-1 text-xs text-slate-500">{row.notes}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">{row.destination}</td>
                    <td className="px-4 py-3">{row.travelStyle}</td>
                    <td className="px-4 py-3">{row.duration}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-10">
          <h3 className="text-lg font-semibold text-ocean">Booking requests</h3>
          <div className="mt-3 space-y-3">
            {bookings.length === 0 && (
              <p className="rounded-xl border border-slate-200 bg-white px-4 py-6 text-slate-500">
                No bookings yet.
              </p>
            )}
            {bookings.map((booking) => {
              const open = expandedId === booking.id;
              return (
                <article key={booking.id} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-ocean">
                        {booking.contact.fullName} · {booking.destinationName}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">
                        {formatWhen(booking.createdAt)} · {booking.travelers} travelers ·{" "}
                        {booking.duration}
                        {booking.startDate ? ` · starts ${booking.startDate}` : ""}
                      </p>
                      <p className="mt-1 text-sm">
                        <a className="text-sky-blue hover:underline" href={`mailto:${booking.contact.email}`}>
                          {booking.contact.email}
                        </a>
                        {" · "}
                        {booking.contact.phone}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={booking.status}
                        onChange={(e) => onStatusChange(booking.id, e.target.value)}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-sm"
                      >
                        {BOOKING_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <Link
                        href={`/admin/bookings/${booking.id}`}
                        className="rounded-lg border border-slate-200 px-3 py-1 text-sm font-medium text-ocean hover:bg-slate-50"
                      >
                        Edit itinerary
                      </Link>
                      <button
                        type="button"
                        disabled={!booking.shareToken}
                        onClick={() => onCopyCustomerLink(booking)}
                        className="rounded-lg border border-forest/30 bg-forest/5 px-3 py-1 text-sm font-medium text-forest hover:bg-forest/10 disabled:opacity-50"
                      >
                        Copy link
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedId(open ? null : booking.id)}
                        className="rounded-lg border border-slate-200 px-3 py-1 text-sm hover:bg-slate-50"
                      >
                        {open ? "Hide" : "Preview"}
                      </button>
                    </div>
                  </div>
                  {booking.contact.notes && (
                    <p className="mt-3 text-sm text-slate-600">
                      <span className="font-medium">Notes:</span> {booking.contact.notes}
                    </p>
                  )}
                  {open && (
                    <ol className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-sm">
                      {booking.days.map((day) => (
                        <li key={day.dayNumber}>
                          <p className="font-medium text-ocean">
                            Day {day.dayNumber}
                            {day.date ? ` (${day.date})` : ""}: {day.title}
                          </p>
                          <p className="text-slate-600">{day.summary}</p>
                          {day.customRequests?.length > 0 && (
                            <p className="mt-1 text-coral">
                              Requests: {day.customRequests.join("; ")}
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

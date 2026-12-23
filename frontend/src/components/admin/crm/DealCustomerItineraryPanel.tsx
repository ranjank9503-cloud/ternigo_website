"use client";

import ItineraryReviewList from "@/components/booking/ItineraryReviewList";
import TripIncludesList from "@/components/booking/TripIncludesList";
import DealBookingEstimatedTotalEditor from "@/components/admin/crm/DealBookingEstimatedTotalEditor";
import { recordDealItineraryOptionShared, type DealDetail } from "@/lib/adminCrmApi";
import {
  customerItineraryShareUrl,
  fetchAdminBooking,
  finalizeAdminBookingShare,
  type AdminBookingRecord,
} from "@/lib/adminApi";
import { formatTripDateRange } from "@/lib/itineraryDates";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function whatsAppShareUrl(phone: string, message: string) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (!digits) return null;
  const intl = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
}

type Props = {
  bookingId: string;
  dealId: string;
  itineraryOptionId?: string;
  onShareLogged?: (detail: DealDetail) => void;
};

export default function DealCustomerItineraryPanel({
  bookingId,
  dealId,
  itineraryOptionId,
  onShareLogged,
}: Props) {
  const [booking, setBooking] = useState<AdminBookingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [sharing, setSharing] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    fetchAdminBooking(bookingId)
      .then(setBooking)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load itinerary."))
      .finally(() => setLoading(false));
  }, [bookingId]);

  useEffect(() => {
    load();
  }, [load]);

  async function ensureShareableBooking(): Promise<AdminBookingRecord> {
    if (!booking) throw new Error("No booking loaded.");
    if (booking.finalizedAt && booking.shareToken) return booking;
    const record = await finalizeAdminBookingShare(booking.id);
    setBooking(record);
    if (!record.shareToken) throw new Error("This booking has no share token.");
    return record;
  }

  async function logShareIfOption() {
    if (!itineraryOptionId || !onShareLogged) return;
    const detail = await recordDealItineraryOptionShared(dealId, itineraryOptionId);
    onShareLogged(detail);
  }

  async function copyCustomerLink() {
    if (!booking) return;
    setSharing(true);
    setError("");
    setMessage("");
    try {
      const record = await ensureShareableBooking();
      const url = customerItineraryShareUrl(record.shareToken!);
      await navigator.clipboard.writeText(url);
      await logShareIfOption();
      setMessage("Customer itinerary link copied — send it by email or WhatsApp.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not prepare link.");
    } finally {
      setSharing(false);
    }
  }

  async function resendViaWhatsApp() {
    if (!booking) return;
    setSharing(true);
    setError("");
    setMessage("");
    try {
      const record = await ensureShareableBooking();
      const url = customerItineraryShareUrl(record.shareToken!);
      const text = `Hi ${record.contact.fullName}, here is your ${record.destinationName} itinerary with Ternigo:\n${url}`;
      const wa = whatsAppShareUrl(record.contact.phone, text);
      if (!wa) throw new Error("Customer phone number is missing.");
      window.open(wa, "_blank", "noopener,noreferrer");
      await logShareIfOption();
      setMessage("WhatsApp opened with the itinerary link.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open WhatsApp.");
    } finally {
      setSharing(false);
    }
  }

  const tripIncludes =
    booking?.tripIncludes ?? booking?.itineraryMeta?.tripIncludes ?? "";
  const tripExcludes =
    booking?.tripExcludes ?? booking?.itineraryMeta?.tripExcludes ?? "";
  const dateRange =
    booking?.startDate && booking.days.length
      ? formatTripDateRange(booking.startDate, booking.days.length)
      : null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Customer itinerary</h3>
          <p className="mt-1 text-sm text-slate-500">
            Day-by-day plan the traveller submitted or that you linked to this deal.
          </p>
        </div>
        {booking ? (
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/admin/bookings/${booking.id}?from=crm&dealId=${encodeURIComponent(dealId)}`}
              className="rounded-lg border border-ocean/30 px-3 py-1.5 text-sm font-semibold text-ocean hover:bg-sky-50"
            >
              Edit itinerary
            </Link>
            <Link
              href={`/admin/bookings/${booking.id}/preview?from=crm&dealId=${encodeURIComponent(dealId)}`}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Preview
            </Link>
            <button
              type="button"
              disabled={sharing}
              onClick={copyCustomerLink}
              className="rounded-lg bg-forest px-3 py-1.5 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-60"
            >
              {sharing ? "Preparing…" : "Copy link to resend"}
            </button>
            {booking.contact.phone ? (
              <button
                type="button"
                disabled={sharing}
                onClick={resendViaWhatsApp}
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
              >
                Resend on WhatsApp
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {loading ? <p className="mt-4 text-sm text-slate-500">Loading itinerary…</p> : null}
      {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}
      {message ? <p className="mt-4 text-sm text-emerald-700">{message}</p> : null}

      {booking ? (
        <>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-slate-500">Booking status</dt>
              <dd className="font-medium capitalize">{booking.status}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Submitted</dt>
              <dd className="font-medium">{formatWhen(booking.createdAt)}</dd>
            </div>
            {dateRange ? (
              <div>
                <dt className="text-slate-500">Travel dates</dt>
                <dd className="font-medium">{dateRange}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-slate-500">Travelers</dt>
              <dd className="font-medium">{booking.travelers}</dd>
            </div>
            <DealBookingEstimatedTotalEditor
              booking={booking}
              onUpdated={setBooking}
            />
            <div className="sm:col-span-2">
              <dt className="text-slate-500">Customer link</dt>
              <dd className="font-medium">
                {booking.finalizedAt
                  ? `Published ${formatWhen(booking.finalizedAt)}`
                  : "Not published yet — use “Copy link to resend” to share"}
              </dd>
            </div>
          </dl>

          {tripIncludes ? (
            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-800">
                Inclusions
              </p>
              <TripIncludesList text={tripIncludes} itemClassName="leading-relaxed" />
            </div>
          ) : null}

          {tripExcludes ? (
            <div className="mt-4 rounded-lg bg-amber-50/80 p-3 text-sm text-slate-700">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-900">
                Exclusions
              </p>
              <TripIncludesList text={tripExcludes} itemClassName="leading-relaxed" />
            </div>
          ) : null}

          <ItineraryReviewList days={booking.days} />
        </>
      ) : null}
    </section>
  );
}

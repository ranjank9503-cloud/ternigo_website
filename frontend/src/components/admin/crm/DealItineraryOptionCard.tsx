"use client";

import {
  archiveDealItineraryOption,
  recordDealItineraryOptionShared,
  selectDealItineraryOption,
  type DealDetail,
  type DealItineraryOption,
} from "@/lib/adminCrmApi";
import {
  customerItineraryShareUrl,
  fetchAdminBooking,
  finalizeAdminBookingShare,
  type AdminBookingRecord,
} from "@/lib/adminApi";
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

function statusBadgeClass(status: string) {
  switch (status) {
    case "SELECTED":
      return "bg-emerald-100 text-emerald-900";
    case "SENT":
      return "bg-sky-100 text-sky-900";
    case "ARCHIVED":
      return "bg-slate-100 text-slate-600";
    default:
      return "bg-amber-50 text-amber-900";
  }
}

type Props = {
  option: DealItineraryOption;
  dealId: string;
  contactPhone: string;
  contactName: string;
  onUpdated: (detail: DealDetail) => void;
};

export default function DealItineraryOptionCard({
  option,
  dealId,
  contactPhone,
  contactName,
  onUpdated,
}: Props) {
  const [booking, setBooking] = useState<AdminBookingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    fetchAdminBooking(option.bookingId)
      .then(setBooking)
      .catch(() => setBooking(null))
      .finally(() => setLoading(false));
  }, [option.bookingId]);

  useEffect(() => {
    load();
  }, [load]);

  async function ensureShareable(): Promise<AdminBookingRecord> {
    if (!booking) throw new Error("Itinerary not loaded.");
    if (booking.finalizedAt && booking.shareToken) return booking;
    const record = await finalizeAdminBookingShare(booking.id);
    setBooking(record);
    if (!record.shareToken) throw new Error("Share link is not ready.");
    return record;
  }

  async function afterShare() {
    const detail = await recordDealItineraryOptionShared(dealId, option.id);
    onUpdated(detail);
  }

  async function copyLink() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const record = await ensureShareable();
      const url = customerItineraryShareUrl(record.shareToken!);
      await navigator.clipboard.writeText(url);
      await afterShare();
      setMessage("Link copied and share logged on this request.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not copy link.");
    } finally {
      setBusy(false);
    }
  }

  async function shareWhatsApp() {
    const phone = booking?.contact.phone || contactPhone;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const record = await ensureShareable();
      const url = customerItineraryShareUrl(record.shareToken!);
      const text = `Hi ${contactName || record.contact.fullName}, here is your ${record.destinationName} itinerary (${option.label}) with Ternigo:\n${url}`;
      const wa = whatsAppShareUrl(phone, text);
      if (!wa) throw new Error("Customer phone number is missing.");
      window.open(wa, "_blank", "noopener,noreferrer");
      await afterShare();
      setMessage("WhatsApp opened — share recorded on this request.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open WhatsApp.");
    } finally {
      setBusy(false);
    }
  }

  async function onSetPrimary() {
    setBusy(true);
    setError("");
    try {
      onUpdated(await selectDealItineraryOption(dealId, option.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not set primary.");
    } finally {
      setBusy(false);
    }
  }

  async function onArchive() {
    if (!window.confirm("Archive this itinerary option?")) return;
    setBusy(true);
    setError("");
    try {
      onUpdated(await archiveDealItineraryOption(dealId, option.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not archive.");
    } finally {
      setBusy(false);
    }
  }

  const summary =
    option.packageLabel ||
    option.destinationName ||
    option.packageSlug.replace(/-/g, " ");
  const days = option.itineraryDayCount;

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold text-slate-900">{option.label}</h4>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusBadgeClass(option.status)}`}
            >
              {option.status}
            </span>
            {option.isPrimary ? (
              <span className="rounded-full bg-forest/15 px-2 py-0.5 text-[10px] font-semibold text-forest">
                Primary
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {summary}
            {days ? ` · ${days} days` : ""}
            {option.lastSharedAt ? ` · Last shared ${formatWhen(option.lastSharedAt)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/admin/bookings/${option.bookingId}?from=crm&dealId=${encodeURIComponent(dealId)}`}
            className="rounded-lg border border-ocean/30 px-2.5 py-1 text-xs font-semibold text-ocean hover:bg-sky-50"
          >
            Edit
          </Link>
          <Link
            href={`/admin/bookings/${option.bookingId}/preview?from=crm&dealId=${encodeURIComponent(dealId)}`}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Preview
          </Link>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || loading}
          onClick={copyLink}
          className="rounded-lg bg-forest px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-light disabled:opacity-60"
        >
          {busy ? "…" : "Copy customer link"}
        </button>
        {(booking?.contact.phone || contactPhone) ? (
          <button
            type="button"
            disabled={busy || loading}
            onClick={shareWhatsApp}
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-60"
          >
            WhatsApp
          </button>
        ) : null}
        {!option.isPrimary && option.status !== "ARCHIVED" ? (
          <button
            type="button"
            disabled={busy}
            onClick={onSetPrimary}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            Set as primary
          </button>
        ) : null}
        {!option.isPrimary && option.status !== "ARCHIVED" ? (
          <button
            type="button"
            disabled={busy}
            onClick={onArchive}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 disabled:opacity-60"
          >
            Archive
          </button>
        ) : null}
      </div>

      {loading ? <p className="mt-2 text-xs text-slate-500">Loading booking…</p> : null}
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      {message ? <p className="mt-2 text-xs text-emerald-700">{message}</p> : null}
    </article>
  );
}

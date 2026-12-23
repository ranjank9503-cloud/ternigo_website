"use client";

import {
  downloadAdminItineraryPdf,
  downloadBookingItineraryPdf,
  downloadSharedItineraryPdf,
} from "@/lib/itineraryPdf";
import { useState } from "react";

type Props = {
  mode: "shared" | "booking" | "admin";
  shareToken?: string;
  bookingId?: string;
  className?: string;
  label?: string;
};

export default function DownloadItineraryPdfButton({
  mode,
  shareToken,
  bookingId,
  className = "",
  label = "Download PDF",
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onClick() {
    setError("");
    setBusy(true);
    try {
      if (mode === "shared") {
        if (!shareToken?.trim()) throw new Error("Share link is not ready.");
        await downloadSharedItineraryPdf(shareToken.trim());
      } else if (mode === "admin") {
        if (!bookingId?.trim()) throw new Error("Booking reference missing.");
        await downloadAdminItineraryPdf(bookingId.trim());
      } else {
        if (!bookingId?.trim()) throw new Error("Booking reference missing.");
        await downloadBookingItineraryPdf(bookingId.trim());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => void onClick()}
        disabled={busy}
        className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-ocean shadow-sm hover:bg-slate-50 disabled:opacity-60"
      >
        {busy ? "Preparing PDF…" : label}
      </button>
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
    </div>
  );
}

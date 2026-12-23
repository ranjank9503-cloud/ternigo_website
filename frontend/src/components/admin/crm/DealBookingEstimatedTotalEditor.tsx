"use client";

import AdminBookingPricingFields, {
  parseInrInput,
} from "@/components/admin/AdminBookingPricingFields";
import {
  saveAdminBookingItinerary,
  type AdminBookingRecord,
} from "@/lib/adminApi";
import { adminBookingItineraryUpdateFromRecord } from "@/lib/adminBookingItinerary";
import { formatInr } from "@/lib/pricing";
import { useEffect, useState } from "react";

type Props = {
  booking: AdminBookingRecord;
  onUpdated: (booking: AdminBookingRecord) => void;
};

export default function DealBookingEstimatedTotalEditor({ booking, onUpdated }: Props) {
  const [editing, setEditing] = useState(false);
  const [estimatedInput, setEstimatedInput] = useState("");
  const [packageInput, setPackageInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const estimated =
    booking.estimatedTotal ?? booking.itineraryMeta?.estimatedTotal ?? null;

  useEffect(() => {
    if (editing) return;
    setEstimatedInput(estimated != null && estimated > 0 ? String(Math.round(estimated)) : "");
    const pkg = booking.packagePrice ?? booking.itineraryMeta?.packagePrice;
    setPackageInput(typeof pkg === "number" && pkg > 0 ? String(Math.round(pkg)) : "");
  }, [booking, editing, estimated]);

  async function onSave() {
    setSaving(true);
    setError("");
    try {
      const estimatedTotal = parseInrInput(estimatedInput);
      const packagePrice = parseInrInput(packageInput);
      const updated = await saveAdminBookingItinerary(
        booking.id,
        adminBookingItineraryUpdateFromRecord(booking, {
          estimatedTotal,
          packagePrice,
        }),
      );
      onUpdated(updated);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save price.");
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <div>
        <dt className="text-slate-500">Quoted price</dt>
        <dd className="mt-0.5 flex flex-wrap items-center gap-2">
          <span className="font-medium">
            {estimated != null && estimated > 0 ? formatInr(estimated) : "Not set"}
          </span>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-xs font-semibold text-ocean hover:underline"
          >
            Edit
          </button>
        </dd>
      </div>
    );
  }

  return (
    <div className="sm:col-span-2 lg:col-span-4">
      <AdminBookingPricingFields
        compact
        estimatedTotal={estimatedInput}
        packagePrice={packageInput}
        onEstimatedTotalChange={setEstimatedInput}
        onPackagePriceChange={setPackageInput}
      />
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={onSave}
          className="rounded-lg bg-forest px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-light disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save price"}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            setEditing(false);
            setError("");
          }}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

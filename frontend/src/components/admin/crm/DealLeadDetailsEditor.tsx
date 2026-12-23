"use client";

import { fetchAdminCatalog } from "@/lib/adminApi";
import { patchDeal, type DealRecord } from "@/lib/adminCrmApi";
import { useEffect, useState } from "react";

type Props = {
  deal: DealRecord;
  onSaved: () => void;
};

export default function DealLeadDetailsEditor({ deal, onSaved }: Props) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [places, setPlaces] = useState<{ slug: string; label: string }[]>([]);
  const [catalogTravelStyles, setCatalogTravelStyles] = useState<string[]>([]);
  const [catalogDurations, setCatalogDurations] = useState<string[]>([]);

  const [contactName, setContactName] = useState(deal.contactName);
  const [contactEmail, setContactEmail] = useState(deal.contactEmail);
  const [contactPhone, setContactPhone] = useState(deal.contactPhone);
  const [packageSlug, setPackageSlug] = useState(deal.selectedPackageSlug ?? "");
  const [destinationLabel, setDestinationLabel] = useState(deal.destinationLabel);
  const [travelStyle, setTravelStyle] = useState(deal.travelStyle || "");
  const [duration, setDuration] = useState(deal.duration || "");
  const [travelers, setTravelers] = useState(
    deal.travelers != null ? String(deal.travelers) : "",
  );
  const [departureDate, setDepartureDate] = useState(deal.departureDate ?? "");
  const [notes, setNotes] = useState(deal.notes ?? "");

  useEffect(() => {
    fetchAdminCatalog()
      .then((catalog) => {
        setPlaces(
          catalog.places.map((p) => ({
            slug: p.slug.trim(),
            label: p.inquiryName || p.title || p.slug,
          })),
        );
        setCatalogTravelStyles(catalog.travelStyles ?? []);
        setCatalogDurations(catalog.durations ?? []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (editing) return;
    setContactName(deal.contactName);
    setContactEmail(deal.contactEmail);
    setContactPhone(deal.contactPhone);
    setPackageSlug(deal.selectedPackageSlug ?? "");
    setDestinationLabel(deal.destinationLabel);
    setTravelStyle(deal.travelStyle || "");
    setDuration(deal.duration || "");
    setTravelers(deal.travelers != null ? String(deal.travelers) : "");
    setDepartureDate(deal.departureDate ?? "");
    setNotes(deal.notes ?? "");
  }, [deal, editing]);

  function onPackageChange(slug: string) {
    setPackageSlug(slug);
    const place = places.find((p) => p.slug === slug);
    if (place) {
      setDestinationLabel(place.label);
    }
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const selected = places.find((p) => p.slug === packageSlug);
      await patchDeal(deal.id, {
        contactName: contactName.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        destinationLabel: destinationLabel.trim() || selected?.label || destinationLabel.trim(),
        packageSlug: packageSlug.trim() || undefined,
        packageLabel: selected?.label || destinationLabel.trim() || undefined,
        travelStyle: travelStyle.trim(),
        duration: duration.trim(),
        travelers: travelers.trim() ? Number(travelers) : null,
        departureDate: departureDate.trim() || null,
        notes: notes.trim(),
      });
      setEditing(false);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save lead details.");
    } finally {
      setBusy(false);
    }
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ocean hover:bg-sky-50"
      >
        Edit lead details
      </button>
    );
  }

  return (
    <form
      onSubmit={onSave}
      className="mt-5 rounded-xl border border-sky-100 bg-sky-50/40 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-slate-900">Edit lead / traveller details</h4>
        <p className="text-xs text-slate-500">
          Updates the deal{deal.bookingId ? " and linked customer itinerary" : ""}.
        </p>
      </div>

      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-xs text-slate-600 sm:col-span-2">
          Full name
          <input
            required
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-xs text-slate-600">
          Email
          <input
            required
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-xs text-slate-600">
          Phone
          <input
            required
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-xs text-slate-600 sm:col-span-2">
          Package / destination
          <select
            value={packageSlug}
            onChange={(e) => onPackageChange(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="">— Custom label only —</option>
            {places.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs text-slate-600 sm:col-span-2">
          Destination label (shown on deal)
          <input
            value={destinationLabel}
            onChange={(e) => setDestinationLabel(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-xs text-slate-600">
          Travel style
          <input
            list="crm-travel-styles"
            value={travelStyle}
            onChange={(e) => setTravelStyle(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <datalist id="crm-travel-styles">
            {catalogTravelStyles.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
        <label className="block text-xs text-slate-600">
          Duration
          <input
            list="crm-durations"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <datalist id="crm-durations">
            {catalogDurations.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </label>
        <label className="block text-xs text-slate-600">
          Travelers
          <input
            type="number"
            min={1}
            value={travelers}
            onChange={(e) => setTravelers(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-xs text-slate-600">
          Departure date
          <input
            type="date"
            value={departureDate}
            onChange={(e) => setDepartureDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-xs text-slate-600 sm:col-span-2">
          Notes / special requests
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-forest px-4 py-2 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save details"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setEditing(false);
            setError("");
          }}
          className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-white"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

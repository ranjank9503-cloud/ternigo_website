"use client";

import CrmDrawer from "@/components/admin/crm/fm0/CrmDrawer";
import { createTripIssue, type DeparturesBoardRow } from "@/lib/adminCrmApi";
import { useEffect, useState } from "react";

const CATEGORIES = [
  { id: "hotel", label: "Hotel or room" },
  { id: "transfer", label: "Transfer" },
  { id: "activity", label: "Activity" },
  { id: "flight", label: "Flight" },
  { id: "health", label: "Health" },
  { id: "documents", label: "Lost documents" },
  { id: "money", label: "Money" },
  { id: "other", label: "Something else" },
] as const;

const SEVERITIES = [
  {
    id: "inconvenience",
    title: "Inconvenience",
    help: "Annoying, but the day goes on",
  },
  {
    id: "day_affected",
    title: "Part of the day affected",
    help: "Something booked didn’t happen or went wrong",
  },
  {
    id: "safety",
    title: "Safety or the trip at risk",
    help: "Health, lost passport, missed flight. Team Lead is alerted.",
  },
] as const;

const REPORTED_VIA = ["phone", "whatsapp", "email", "portal", "in_person"];

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
  preset?: DeparturesBoardRow | null;
};

export default function CrmLogTripIssueDrawer({ open, onClose, onCreated, preset }: Props) {
  const [journeyId, setJourneyId] = useState("");
  const [dealId, setDealId] = useState("");
  const [label, setLabel] = useState("");
  const [category, setCategory] = useState<string>("transfer");
  const [severity, setSeverity] = useState<string>("day_affected");
  const [description, setDescription] = useState("");
  const [reportedVia, setReportedVia] = useState("whatsapp");
  const [partnerName, setPartnerName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (preset?.journeyId) {
      setJourneyId(preset.journeyId);
      setDealId(preset.dealId ?? "");
      setLabel(
        [preset.contactName, preset.destinationLabel, preset.journeyNumber]
          .filter(Boolean)
          .join(" · "),
      );
    } else {
      setJourneyId("");
      setDealId("");
      setLabel("");
    }
    setError("");
  }, [open, preset]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!journeyId && !dealId) {
      setError("Select a travelling journey (use a row on the board first).");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await createTripIssue({
        journeyId: journeyId || undefined,
        dealId: dealId || undefined,
        category,
        severity,
        description,
        reportedVia,
        partnerName: partnerName.trim() || undefined,
      });
      onCreated?.();
      onClose();
      setDescription("");
      setPartnerName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log issue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <CrmDrawer
      open={open}
      title="Log a trip issue"
      description="FM4 · Only what happened and how serious are required."
      onClose={onClose}
      widthClass="max-w-xl"
    >
      <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
        {label ? (
          <div className="rounded-xl bg-[var(--crm-mist)] px-3 py-3 text-sm">
            <b>{label}</b>
          </div>
        ) : (
          <p className="crm-muted m-0 text-sm">
            Open a traveller from Departing soon or Travelling now, then log an issue — or paste a
            journey ID:
          </p>
        )}
        {!preset?.journeyId ? (
          <label className="block text-sm font-semibold">
            Journey ID
            <input
              className="crm-input mt-2 w-full"
              value={journeyId}
              onChange={(e) => setJourneyId(e.target.value)}
              placeholder="UUID from journey hub URL"
            />
          </label>
        ) : null}

        <div>
          <span className="text-sm font-semibold">What happened?</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${
                  category === c.id
                    ? "border-[var(--crm-ink)] bg-[var(--crm-ink)] text-white"
                    : "border-[var(--crm-line-strong)] bg-white"
                }`}
                onClick={() => setCategory(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="text-sm font-semibold">How serious?</span>
          <div className="mt-2 flex flex-col gap-2">
            {SEVERITIES.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`rounded-xl border px-3 py-3 text-left ${
                  severity === s.id
                    ? "border-[var(--crm-ink)] bg-[var(--crm-surface)] shadow-[inset_0_0_0_1px_var(--crm-ink)]"
                    : "border-[var(--crm-line)]"
                }`}
                onClick={() => setSeverity(s.id)}
              >
                <b className="block text-sm">{s.title}</b>
                <span className="crm-muted text-xs">{s.help}</span>
              </button>
            ))}
          </div>
        </div>

        <label className="block text-sm font-semibold">
          What did they tell you?
          <textarea
            required
            className="crm-input mt-2 min-h-[100px] w-full"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Partner involved
            <input
              className="crm-input mt-2 w-full"
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              placeholder="Optional"
            />
          </label>
          <label className="block text-sm font-semibold">
            Reported via
            <select
              className="crm-input mt-2 w-full"
              value={reportedVia}
              onChange={(e) => setReportedVia(e.target.value)}
            >
              {REPORTED_VIA.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>

        {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

        <div className="mt-auto flex justify-end gap-2 border-t border-[var(--crm-line)] pt-4">
          <button type="button" className="crm-btn-secondary text-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="crm-btn-primary text-sm" disabled={busy}>
            Log issue
          </button>
        </div>
      </form>
    </CrmDrawer>
  );
}
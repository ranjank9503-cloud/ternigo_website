"use client";

import {
  postTravellerDisposition,
  type CrmTravellerRecord,
} from "@/lib/adminCrmApi";
import { stageChipClass, stageLabel } from "@/lib/crm/leadsListUtils";
import { useEffect, useState } from "react";

const CHANNELS = [
  { id: "call", label: "Call" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "email", label: "Email" },
  { id: "meeting", label: "Meeting" },
];

const OUTCOMES = [
  { id: "connected", label: "Connected" },
  { id: "no_answer", label: "No answer" },
  { id: "busy", label: "Busy" },
  { id: "switched_off", label: "Switched off" },
  { id: "wrong_number", label: "Wrong number" },
  { id: "asked_to_call_back", label: "Asked to call back" },
  { id: "replied_whatsapp_email", label: "Replied (WA / email)" },
];

const STATUSES = [
  "Untouched",
  "Discovery",
  "Planning itinerary",
  "Quote sent",
  "Negotiating",
  "On hold",
  "Lost",
  "Not interested",
  "Booked",
];

function defaultFollowUpLocal(hoursAhead = 2) {
  const d = new Date(Date.now() + hoursAhead * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function OptionPills<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          className="crm-opt-pill"
          aria-pressed={value === opt.id}
          onClick={() => onChange(opt.id)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export default function CrmDispositionDrawer({
  traveller,
  open,
  onClose,
  onSaved,
  presetStatus,
  presetStage,
  taskId,
}: {
  traveller: CrmTravellerRecord | null;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  presetStatus?: string;
  presetStage?: string;
  taskId?: string;
}) {
  const [channel, setChannel] = useState("call");
  const [outcome, setOutcome] = useState("connected");
  const [status, setStatus] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [followUpLocal, setFollowUpLocal] = useState(defaultFollowUpLocal);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!traveller || !open) return;
    setStatus(presetStatus || traveller.status || "Discovery");
    setFollowUpLocal(defaultFollowUpLocal());
    setError("");
  }, [traveller, open, presetStatus]);

  if (!open || !traveller) return null;

  const closed = ["Lost", "Not interested", "Booked"].includes(status);
  const needsReason = status === "Lost" || status === "Not interested" || status === "On hold";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await postTravellerDisposition(traveller!.id, {
        channel,
        outcome,
        status,
        stage: presetStage || traveller!.stage,
        note,
        reason: needsReason ? reason : undefined,
        nextFollowUpAt: closed ? undefined : new Date(followUpLocal).toISOString(),
        version: traveller!.version,
        taskId,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
      <button type="button" className="flex-1 cursor-default" aria-label="Close" onClick={onClose} />
      <DispositionPanel traveller={traveller} onSubmit={onSubmit} onClose={onClose} busy={busy} error={error}>
        <StatusTransitionBar traveller={traveller} status={status} setStatus={setStatus} />
        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-2 text-sm font-semibold text-[var(--crm-ink)]">
            How did you reach them? <span className="text-[var(--crm-danger)]">*</span>
          </legend>
          <OptionPills options={CHANNELS} value={channel as (typeof CHANNELS)[number]["id"]} onChange={setChannel} />
        </fieldset>
        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-2 text-sm font-semibold text-[var(--crm-ink)]">
            Outcome <span className="text-[var(--crm-danger)]">*</span>
          </legend>
          <OptionPills options={OUTCOMES} value={outcome as (typeof OUTCOMES)[number]["id"]} onChange={setOutcome} />
        </fieldset>
        {needsReason ? (
          <label className="text-sm">
            <span className="font-semibold text-[var(--crm-ink)]">Reason</span>
            <input
              className="mt-1 w-full rounded-xl border-[1.5px] border-[var(--crm-line-strong)] px-3 py-2"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </label>
        ) : null}
        {!closed ? (
          <label className="text-sm">
            <span className="font-semibold text-[var(--crm-ink)]">Next follow-up</span>
            <input
              type="datetime-local"
              className="mt-1 w-full rounded-xl border-[1.5px] border-[var(--crm-line-strong)] px-3 py-2"
              value={followUpLocal}
              onChange={(e) => setFollowUpLocal(e.target.value)}
              required
            />
          </label>
        ) : (
          <div className="crm-notice crm-notice--warning" role="status">
            <div>
              <p className="crm-notice-title">No follow-up needed</p>
              <p className="m-0 text-sm">Closed leads do not need a next step.</p>
            </div>
          </div>
        )}
        <label className="text-sm">
          <span className="font-semibold text-[var(--crm-ink)]">Note</span>
          <textarea
            className="mt-1 w-full rounded-xl border-[1.5px] border-[var(--crm-line-strong)] px-3 py-2"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      </DispositionPanel>
    </div>
  );
}

function StatusTransitionBar({
  traveller,
  status,
  setStatus,
}: {
  traveller: CrmTravellerRecord;
  status: string;
  setStatus: (s: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 rounded-xl bg-[var(--crm-soft)] px-3.5 py-3 text-sm">
      <span className={`crm-chip h-[26px] min-h-0 ${stageChipClass(traveller.stage)}`}>
        {stageLabel(traveller.stage)}
      </span>
      <span className="font-semibold">{traveller.status}</span>
      <span className="crm-muted">→</span>
      <label className="sr-only" htmlFor="disposition-status">
        New status
      </label>
      <select
        id="disposition-status"
        className="h-10 max-w-[220px] rounded-xl border-[1.5px] border-[var(--crm-line-strong)] bg-white px-2 text-sm font-semibold"
        value={status}
        onChange={(e) => setStatus(e.target.value)}
      >
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
    </div>
  );
}

function DispositionPanel({
  traveller,
  children,
  onSubmit,
  onClose,
  busy,
  error,
}: {
  traveller: CrmTravellerRecord;
  children: React.ReactNode;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  busy: boolean;
  error: string;
}) {
  return (
    <form
      onSubmit={onSubmit}
      className="flex h-full w-full max-w-lg flex-col bg-[var(--crm-raised)] shadow-xl"
    >
      <header className="border-b border-[var(--crm-line)] px-7 py-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display m-0 text-xl font-bold text-[var(--crm-ink)]">Log outcome</h2>
            <p className="crm-muted m-0 mt-1 text-sm">{traveller.name}</p>
            <p className="crm-muted m-0 text-sm">Every update is logged with what happens next.</p>
          </div>
          <button
            type="button"
            className="crm-icon-btn border-0 bg-[#f1f4f7]"
            aria-label="Close"
            onClick={onClose}
          >
            ×
          </button>
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-7 py-5">
        {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
        {children}
      </div>
      <footer className="flex items-center gap-3 border-t border-[var(--crm-line)] px-7 py-4">
        <span className="crm-muted flex-1 text-xs">Save when disposition is complete.</span>
        <button type="button" className="crm-btn-quiet text-sm" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button type="submit" className="crm-btn-primary text-sm" disabled={busy}>
          {busy ? "Saving…" : "Save update"}
        </button>
      </footer>
    </form>
  );
}
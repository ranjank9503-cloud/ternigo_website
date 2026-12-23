"use client";

import {
  acceptPublicQuote,
  submitPublicQuoteChangeRequest,
  type PublicQuotePayload,
} from "@/lib/api";
import { formatQuoteInr } from "@/lib/crm/quoteApproval";
import Link from "next/link";
import { useState } from "react";

type Props = {
  token: string;
  initial: PublicQuotePayload;
};

function formatExpiry(iso: string | null) {
  if (!iso) return null;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export default function PublicTravellerQuoteView({ token, initial }: Props) {
  const [payload, setPayload] = useState(initial);
  const [busy, setBusy] = useState<"accept" | "change" | null>(null);
  const [error, setError] = useState("");
  const [changeNote, setChangeNote] = useState("");
  const [showChangeForm, setShowChangeForm] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState<string>(() => {
    const rec = payload.options.find((o) => o.isPrimary);
    return rec?.id ?? payload.options[0]?.id ?? "";
  });

  const { quote, options, actions } = payload;
  const accepted = quote.status === "ACCEPTED";
  const changeSent = Boolean(quote.changeRequestAt);

  const requiresPick =
    Boolean(actions.requiresOptionPick) || (options.length > 1 && actions.canAccept);
  const selectedOption = options.find((o) => o.id === selectedOptionId) ?? null;
  const displayAmountPaise = selectedOption?.amountPaise ?? quote.amountPaise;

  async function onAccept() {
    if (requiresPick && !selectedOptionId) {
      setError("Please select an itinerary option first.");
      return;
    }
    setBusy("accept");
    setError("");
    try {
      const next = await acceptPublicQuote(token, {
        dealItineraryOptionId: selectedOptionId || undefined,
      });
      setPayload(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Accept failed.");
    } finally {
      setBusy(null);
    }
  }

  async function onChangeRequest(e: React.FormEvent) {
    e.preventDefault();
    setBusy("change");
    setError("");
    try {
      const next = await submitPublicQuoteChangeRequest(token, changeNote);
      setPayload(next);
      setShowChangeForm(false);
      setChangeNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send request.");
    } finally {
      setBusy(null);
    }
  }

  const blockMessages: Record<string, string> = {
    expired: "This quote has expired. Message your travel expert for an updated link.",
    superseded: "There is a newer quote — use the latest link we sent you.",
    already_accepted: "You already accepted this quote.",
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <header className="text-center">
        <span className="mb-3 inline-block rounded-full bg-sunset/10 px-4 py-1.5 text-xs font-semibold text-sunset">
          Your trip quote
        </span>
        <h1 className="text-3xl font-bold text-ocean">
          {quote.destinationLabel || "Your journey"}
        </h1>
        <p className="mt-2 text-slate-600">
          Hi {quote.contactFirstName}
          {quote.quoteNumber ? ` · ${quote.quoteNumber}` : ""}
          {quote.version ? ` · Version ${quote.version}` : ""}
        </p>
        {quote.expiresAt && !accepted ? (
          <p className="mt-1 text-sm text-slate-500">Valid until {formatExpiry(quote.expiresAt)}</p>
        ) : null}
      </header>

      {accepted ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-center">
          <p className="font-semibold text-emerald-800">Quote accepted</p>
          <p className="mt-1 text-sm text-emerald-700">
            Our team will share payment details shortly. Questions? Reply on WhatsApp or email.
          </p>
        </div>
      ) : null}

      {changeSent && !accepted ? (
        <div className="rounded-2xl border border-sky-200 bg-sky-50 px-5 py-4 text-sm text-sky-900">
          Change request received — we&apos;ll send an updated quote within 12 hours on business days.
        </div>
      ) : null}

      {!accepted && actions.blockReason && !actions.canAccept && !actions.canRequestChanges ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          {blockMessages[actions.blockReason] ?? "This quote is not available."}
        </div>
      ) : null}

      {quote.summary ? (
        <p className="text-center text-sm leading-relaxed text-slate-600">{quote.summary}</p>
      ) : null}

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-ocean">Itinerary options</h2>
        {options.length === 0 ? (
          <p className="text-sm text-slate-600">Your expert is finalising day-by-day details.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {options.map((opt) => {
              const selectable = requiresPick && !accepted && actions.canAccept;
              const isSelected = selectedOptionId === opt.id;
              return (
              <li
                key={opt.id}
                role={selectable ? "button" : undefined}
                tabIndex={selectable ? 0 : undefined}
                onClick={selectable ? () => setSelectedOptionId(opt.id) : undefined}
                onKeyDown={
                  selectable
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedOptionId(opt.id);
                        }
                      }
                    : undefined
                }
                className={`flex flex-col gap-3 rounded-2xl border bg-white p-5 shadow-sm ${
                  isSelected ? "border-sunset ring-2 ring-sunset/20" : "border-slate-200"
                } ${selectable ? "cursor-pointer" : ""}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="m-0 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {opt.optionCode ? `Option ${opt.optionCode} · ` : ""}
                      {opt.label}
                      {opt.isPrimary ? " · Recommended" : ""}
                    </p>
                    <p className="m-0 mt-1 font-medium text-ocean">{opt.packageLabel}</p>
                    {opt.itineraryDayCount ? (
                      <p className="m-0 mt-1 text-sm text-slate-500">
                        {opt.itineraryDayCount} days
                      </p>
                    ) : null}
                  </div>
                  <p className="m-0 text-2xl font-bold tabular-nums text-ocean">
                    {formatQuoteInr(opt.amountPaise)}
                  </p>
                </div>
                {opt.itinerarySharePath ? (
                  <Link
                    href={opt.itinerarySharePath}
                    className="text-sm font-semibold text-sky-600 no-underline hover:underline"
                  >
                    View full day-by-day itinerary →
                  </Link>
                ) : null}
              </li>
            );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
          <span className="text-sm font-medium text-slate-600">Quoted total</span>
          <span className="text-3xl font-bold tabular-nums text-ocean">
            {formatQuoteInr(displayAmountPaise)}
          </span>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Prices in {quote.currency}. Taxes and visa fees may apply per your destination — your expert
          confirms inclusions before payment.
        </p>

        {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}

        {!accepted && (actions.canAccept || actions.canRequestChanges) ? (
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            {actions.canAccept ? (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void onAccept()}
                className="rounded-full bg-sunset px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
              >
                {busy === "accept" ? "Accepting…" : "Accept this quote"}
              </button>
            ) : null}
            {actions.canRequestChanges ? (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => setShowChangeForm((v) => !v)}
                className="rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-ocean"
              >
                Request changes
              </button>
            ) : null}
          </div>
        ) : null}

        {showChangeForm && actions.canRequestChanges ? (
          <form onSubmit={(e) => void onChangeRequest(e)} className="mt-4 flex flex-col gap-3">
            <label className="text-sm font-medium text-slate-700">
              What should we adjust?
              <textarea
                className="mt-2 min-h-[100px] w-full rounded-xl border border-slate-200 p-3 text-sm"
                value={changeNote}
                onChange={(e) => setChangeNote(e.target.value)}
                placeholder="Dates, hotels, activities, budget…"
                required
                minLength={8}
              />
            </label>
            <button
              type="submit"
              disabled={busy === "change"}
              className="self-start rounded-full bg-ocean px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy === "change" ? "Sending…" : "Send change request"}
            </button>
          </form>
        ) : null}
      </section>
    </div>
  );
}
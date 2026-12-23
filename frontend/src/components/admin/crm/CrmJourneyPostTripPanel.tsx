"use client";

import {
  closeJourney,
  fetchJourneyPostTrip,
  saveJourneyFeedback,
  type JourneyFeedback,
  type JourneyChangeRequest,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const HIGHLIGHTS = [
  "Hotels",
  "Activities",
  "Transfers",
  "Value for money",
  "Planning was easy",
  "Travel Expert",
] as const;

const RATING_KEYS = [
  { key: "hotels", label: "Hotels" },
  { key: "activities", label: "Activities" },
  { key: "transfers", label: "Transfers" },
  { key: "expert", label: "Travel Expert" },
] as const;

export default function CrmJourneyPostTripPanel({ journeyId }: { journeyId: string }) {
  const [journeyNumber, setJourneyNumber] = useState("");
  const [status, setStatus] = useState("");
  const [feedback, setFeedback] = useState<JourneyFeedback | null>(null);
  const [changes, setChanges] = useState<JourneyChangeRequest[]>([]);
  const [nps, setNps] = useState("");
  const [summary, setSummary] = useState("");
  const [nextTrip, setNextTrip] = useState("");
  const [highlights, setHighlights] = useState<string[]>([]);
  const [starRatings, setStarRatings] = useState<Record<string, number>>({});
  const [shareConsent, setShareConsent] = useState<"public" | "private">("private");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetchJourneyPostTrip(journeyId)
      .then((data) => {
        setJourneyNumber(data.journey.journeyNumber ?? journeyId);
        setStatus(data.journey.journeyStatus ?? "");
        setFeedback(data.feedback);
        setChanges(data.changes ?? []);
        if (data.feedback) {
          setNps(data.feedback.nps != null ? String(data.feedback.nps) : "");
          setSummary(data.feedback.summary ?? "");
          setNextTrip(data.feedback.nextTripInterest ?? "");
          const ratings = (data.feedback.ratings ?? {}) as Record<string, unknown>;
          setHighlights(Array.isArray(ratings.highlights) ? (ratings.highlights as string[]) : []);
          setStarRatings(
            typeof ratings.stars === "object" && ratings.stars
              ? (ratings.stars as Record<string, number>)
              : {},
          );
          setShareConsent(ratings.shareConsent === "public" ? "public" : "private");
        }
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [journeyId]);

  useEffect(() => {
    load();
  }, [load]);

  async function onSaveFeedback(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await saveJourneyFeedback(journeyId, {
        nps: nps === "" ? null : Number(nps),
        summary,
        nextTripInterest: nextTrip,
        source: "staff",
        ratings: {
          highlights,
          stars: starRatings,
          shareConsent,
        },
      });
      setFeedback(res.feedback);
      setMessage("Feedback saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  async function onClose() {
    if (!confirm("Mark this journey Complete?")) return;
    setBusy(true);
    try {
      await closeJourney(journeyId);
      setMessage("Journey closed.");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Close failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href={`/admin/crm/journeys/${journeyId}`}
            className="text-sm font-semibold text-[var(--crm-accent)]"
          >
            ← {journeyNumber}
          </Link>
          <h1 className="font-display m-0 mt-1 text-2xl font-bold">Back home · feedback & next trip</h1>
          <p className="crm-muted m-0 mt-1 text-sm">L7 · FM8 feedback capture · Status: {status || "—"}</p>
        </div>
        {status !== "Complete" ? (
          <button type="button" className="crm-btn-primary text-sm" disabled={busy} onClick={onClose}>
            Close journey
          </button>
        ) : (
          <span className="crm-tag bg-[#e3f4f2] text-[var(--crm-success)]">Completed</span>
        )}
      </div>

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {message ? <p className="text-sm text-[var(--crm-accent)]">{message}</p> : null}

      <form onSubmit={onSaveFeedback} className="crm-card space-y-4 p-6">
        <h2 className="font-display m-0 text-lg font-bold">Feedback</h2>
        <div>
          <span className="text-sm font-semibold">NPS (0–10)</span>
          <div className="mt-2 grid grid-cols-11 gap-1">
            {Array.from({ length: 11 }, (_, i) => (
              <button
                key={i}
                type="button"
                className={`h-10 rounded-lg text-sm font-bold ${
                  nps === String(i)
                    ? "bg-[var(--crm-ink)] text-white"
                    : "border border-[var(--crm-line-strong)] bg-white"
                }`}
                onClick={() => setNps(String(i))}
              >
                {i}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="text-sm font-semibold">What made it great?</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {HIGHLIGHTS.map((h) => {
              const on = highlights.includes(h);
              return (
                <button
                  key={h}
                  type="button"
                  className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${
                    on
                      ? "border-[var(--crm-ink)] bg-[var(--crm-ink)] text-white"
                      : "border-[var(--crm-line-strong)]"
                  }`}
                  onClick={() =>
                    setHighlights((prev) =>
                      on ? prev.filter((x) => x !== h) : [...prev, h],
                    )
                  }
                >
                  {h}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <span className="text-sm font-semibold">Rate each part</span>
          <ul className="m-0 mt-2 list-none divide-y divide-[var(--crm-line)] p-0">
            {RATING_KEYS.map(({ key, label }) => (
              <li key={key} className="flex items-center justify-between py-2 text-sm">
                <span>{label}</span>
                <span className="text-lg tracking-wider">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={
                        (starRatings[key] ?? 0) >= n ? "text-[#e8a400]" : "text-[var(--crm-line)]"
                      }
                      onClick={() => setStarRatings((prev) => ({ ...prev, [key]: n }))}
                      aria-label={`${n} stars`}
                    >
                      ★
                    </button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <label className="block text-sm font-semibold">
          Summary
          <textarea
            className="crm-input mt-2 min-h-[120px] w-full"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Traveller quote or call notes"
          />
        </label>
        <div>
          <span className="text-sm font-semibold">Share testimonial?</span>
          <div className="mt-2 flex flex-col gap-2">
            {(
              [
                ["public", "Yes, with first name only"],
                ["private", "Keep private (team only)"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`rounded-xl border px-3 py-2 text-left text-sm ${
                  shareConsent === id ? "border-[var(--crm-ink)] bg-[var(--crm-surface)]" : ""
                }`}
                onClick={() => setShareConsent(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className="block text-sm font-semibold">
          Next trip interest
          <input
            className="crm-input mt-2 w-full"
            value={nextTrip}
            onChange={(e) => setNextTrip(e.target.value)}
            placeholder="e.g. Japan cherry blossom 2027"
          />
        </label>
        <button type="submit" className="crm-btn-primary text-sm" disabled={busy}>
          Save feedback
        </button>
        {feedback?.capturedAt ? (
          <p className="crm-muted m-0 text-xs">
            Last captured {new Date(feedback.capturedAt).toLocaleString("en-IN")}
          </p>
        ) : null}
      </form>

      <section className="crm-card p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display m-0 text-lg font-bold">Open change requests</h2>
          <Link
            href={`/admin/crm/journeys/${journeyId}/changes`}
            className="text-sm font-semibold text-[var(--crm-accent)]"
          >
            L8 workspace →
          </Link>
        </div>
        {changes.length === 0 ? (
          <p className="crm-muted mt-3 text-sm">No formal change requests logged.</p>
        ) : (
          <ul className="m-0 mt-3 list-none divide-y divide-[var(--crm-line)] p-0">
            {changes.slice(0, 5).map((c) => (
              <li key={c.id} className="py-2 text-sm">
                <b>{c.title}</b>
                <span className="crm-muted"> · {c.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
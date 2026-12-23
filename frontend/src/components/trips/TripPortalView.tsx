"use client";

import {
  fetchTravelerPortalDeal,
  submitPortalDailyCheckIn,
  uploadPortalDocument,
  type TravelerPortalPayload,
} from "@/lib/authApi";
import { formatInr } from "@/lib/pricing";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Tab = "overview" | "payments" | "documents" | "itinerary" | "kit";

function progressBarClass(state: string) {
  if (state === "done") return "bg-teal";
  if (state === "current") return "bg-ocean";
  return "bg-slate-200";
}

function chipClass(statusLabel: string) {
  if (statusLabel.includes("Verified")) return "bg-teal/15 text-teal";
  if (statusLabel.includes("review")) return "bg-amber/15 text-amber-900";
  if (statusLabel.includes("Re-upload")) return "bg-red-50 text-red-700";
  return "bg-slate-100 text-slate-600";
}

export default function TripPortalView({ dealId }: { dealId: string }) {
  const [portal, setPortal] = useState<TravelerPortalPayload | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadDoc, setUploadDoc] = useState<string | null>(null);
  const [checkInNote, setCheckInNote] = useState("");
  const [checkInMood, setCheckInMood] = useState<"great" | "ok" | "issue">("ok");
  const [checkInBusy, setCheckInBusy] = useState(false);

  const reload = useCallback(async () => {
    setError(null);
    const data = await fetchTravelerPortalDeal(dealId);
    setPortal(data);
  }, [dealId]);

  useEffect(() => {
    reload()
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load trip."))
      .finally(() => setLoading(false));
  }, [reload]);

  async function onFilePick(docId: string, file: File | null) {
    if (!file) return;
    setUploading(docId);
    setError(null);
    try {
      await uploadPortalDocument(dealId, docId, file);
      setUploadDoc(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(null);
    }
  }

  if (loading) {
    return <p className="text-slate-500">Loading your trip…</p>;
  }

  if (error && !portal) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
        <p>{error}</p>
        <Link href="/account" className="mt-2 inline-block font-semibold text-ocean">
          Back to account
        </Link>
      </div>
    );
  }

  if (!portal) return null;

  const tabs: { key: Tab; label: string }[] = [
    { key: "overview", label: "Overview" },
    { key: "payments", label: "Payments" },
    { key: "documents", label: "Documents" },
    { key: "itinerary", label: "Itinerary" },
    { key: "kit", label: "Travel kit" },
  ];

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PortalHero portal={portal} />

      <nav
        className="sticky top-0 z-10 -mx-1 flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-sm backdrop-blur md:flex-wrap md:overflow-visible"
        aria-label="Trip sections"
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`shrink-0 rounded-full border px-3.5 py-2 text-sm font-semibold transition md:px-4 ${
              tab === t.key
                ? "border-ocean bg-ocean text-white"
                : "border-slate-200 bg-white text-ocean hover:border-coral"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      {portal.onTrip ? (
        <DailyCheckInCard
          portal={portal}
          note={checkInNote}
          mood={checkInMood}
          busy={checkInBusy}
          onNoteChange={setCheckInNote}
          onMoodChange={setCheckInMood}
          onSubmit={async () => {
            setCheckInBusy(true);
            setError(null);
            try {
              await submitPortalDailyCheckIn(dealId, {
                note: checkInNote,
                mood: checkInMood,
                needsHelp: checkInMood === "issue",
              });
              await reload();
              setCheckInNote("");
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not send check-in.");
            } finally {
              setCheckInBusy(false);
            }
          }}
        />
      ) : null}

      {tab === "overview" ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-semibold text-ocean">
            {portal.onTrip ? "Trip underway" : "Getting ready"}
          </h2>
          <div className="mt-4 flex gap-2">
            {portal.progress.map((step) => (
              <div key={step.id} className="flex-1 space-y-2 text-center text-xs font-medium text-slate-600">
                <span
                  className={`block h-1.5 rounded-full ${progressBarClass(step.state)}`}
                  aria-hidden
                />
                {step.label}
              </div>
            ))}
          </div>
          {portal.pendingPaymentLink ? (
            <p className="mt-6">
              <a
                href={portal.pendingPaymentLink}
                className="inline-flex rounded-full bg-coral px-5 py-2.5 text-sm font-semibold text-white hover:bg-coral/90"
                target="_blank"
                rel="noopener noreferrer"
              >
                Pay deposit
              </a>
            </p>
          ) : (
            <p className="mt-4 text-sm text-slate-600">
              {portal.paidPaise > 0
                ? `We've received ${formatInr(portal.paidPaise / 100)} toward this trip.`
                : "Your travel expert will share a payment link when it's time to book."}
            </p>
          )}
        </section>
      ) : null}

      {tab === "payments" ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-semibold text-ocean">Payments</h2>
          {portal.payments.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">No payment requests yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {portal.payments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{formatInr(p.amountPaise / 100)}</p>
                    <p className="text-slate-500">
                      {p.status === "PAID" ? "Paid" : "Due"}
                      {p.receiptNumber ? ` · Receipt ${p.receiptNumber}` : ""}
                    </p>
                  </div>
                  {p.paymentLinkUrl && p.status !== "PAID" ? (
                    <a
                      href={p.paymentLinkUrl}
                      className="font-semibold text-ocean hover:text-coral"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Pay now
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "itinerary" ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-semibold text-ocean">Itinerary</h2>
          {portal.itinerary ? (
            <div className="mt-4">
              <p className="font-semibold text-slate-900">{portal.itinerary.label}</p>
              {portal.itinerary.itineraryDayCount ? (
                <p className="mt-1 text-sm text-slate-600">
                  {portal.itinerary.itineraryDayCount} days
                </p>
              ) : null}
              <Link
                href={portal.itinerary.sharePath}
                className="mt-4 inline-flex rounded-full bg-ocean px-5 py-2.5 text-sm font-semibold text-white hover:bg-ocean/90"
              >
                View day-by-day plan
              </Link>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-600">
              Your expert is finalising the day-by-day plan. It will appear here once shared.
            </p>
          )}
        </section>
      ) : null}

      {tab === "kit" ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-semibold text-ocean">Travel kit</h2>
          <p className="mt-2 text-sm text-slate-600">{portal.travelKit.message}</p>
          {portal.travelKit.voucherReady ? (
            <p className="mt-3 text-sm font-semibold text-teal">
              Kit released
              {portal.travelKit.voucherGeneratedAt
                ? ` · ${new Date(portal.travelKit.voucherGeneratedAt).toLocaleDateString("en-IN")}`
                : ""}
            </p>
          ) : (
            <p className="mt-3 text-sm text-slate-500">
              Complete payments and document verification in the Documents tab to unlock.
            </p>
          )}
        </section>
      ) : null}

      {tab === "documents" ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-semibold text-ocean">Documents</h2>
          <p className="mt-1 text-sm text-slate-600">
            Upload clear copies — you can replace files until we verify them.
          </p>
          <ul className="mt-4 space-y-4">
            {portal.documents.map((doc) => (
              <li
                key={doc.id}
                className="rounded-xl border border-slate-100 bg-slate-50/50 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">{doc.title}</p>
                    <p className="text-sm text-slate-600">{doc.hint}</p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${chipClass(
                      doc.upload?.statusLabel ?? "Not uploaded",
                    )}`}
                  >
                    {doc.upload?.statusLabel ?? "Not uploaded"}
                  </span>
                </div>
                {doc.upload?.reviewerNote ? (
                  <p className="mt-2 text-sm text-red-700">{doc.upload.reviewerNote}</p>
                ) : null}
                {doc.canUpload ? (
                  <div className="mt-3">
                    {uploadDoc === doc.id ? (
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        disabled={uploading === doc.id}
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          void onFilePick(doc.id, file);
                          e.target.value = "";
                        }}
                        className="text-sm"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setUploadDoc(doc.id)}
                        disabled={Boolean(uploading)}
                        className="rounded-full border border-ocean px-4 py-2 text-sm font-semibold text-ocean hover:bg-ocean/5"
                      >
                        {uploading === doc.id ? "Uploading…" : "Upload"}
                      </button>
                    )}
                  </div>
                ) : doc.upload ? (
                  <p className="mt-2 text-xs text-slate-500">
                    {doc.upload.originalFilename} ·{" "}
                    {new Date(doc.upload.uploadedAt).toLocaleDateString("en-IN")}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function DailyCheckInCard({
  portal,
  note,
  mood,
  busy,
  onNoteChange,
  onMoodChange,
  onSubmit,
}: {
  portal: TravelerPortalPayload;
  note: string;
  mood: "great" | "ok" | "issue";
  busy: boolean;
  onNoteChange: (v: string) => void;
  onMoodChange: (v: "great" | "ok" | "issue") => void;
  onSubmit: () => void | Promise<void>;
}) {
  if (portal.todayCheckIn) {
    return (
      <section className="rounded-2xl border border-teal/30 bg-teal/5 p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold text-ocean">Today&apos;s check-in</h2>
        <p className="mt-1 text-sm text-slate-700">
          {portal.todayCheckIn.note.trim() || "Thanks — we&apos;ve got your update for today."}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          {portal.todayCheckIn.needsHelp
            ? "Your travel expert will reach out shortly."
            : "You can update again tomorrow."}
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-coral/30 bg-white p-5 shadow-sm">
      <h2 className="font-display text-lg font-semibold text-ocean">Daily check-in</h2>
      <p className="mt-1 text-sm text-slate-600">A quick hello helps us know you&apos;re doing well on the road.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {(
          [
            ["great", "All good"],
            ["ok", "OK"],
            ["issue", "Need help"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => onMoodChange(key)}
            className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
              mood === key
                ? "border-ocean bg-ocean text-white"
                : "border-slate-200 text-ocean hover:border-coral"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="mt-4 block text-sm font-medium text-slate-700">
        Optional note
        <textarea
          value={note}
          onChange={(e) => onNoteChange(e.target.value)}
          rows={2}
          maxLength={500}
          placeholder="e.g. Loving Hội An!"
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
        />
      </label>
      <button
        type="button"
        disabled={busy}
        onClick={() => void onSubmit()}
        className="mt-4 rounded-full bg-coral px-5 py-2.5 text-sm font-semibold text-white hover:bg-coral/90 disabled:opacity-60"
      >
        {busy ? "Sending…" : "Send check-in"}
      </button>
    </section>
  );
}

function PortalHero({ portal }: { portal: TravelerPortalPayload }) {
  return (
    <header className="rounded-2xl bg-ocean p-6 text-white shadow-md">
      <p className="text-xs font-semibold uppercase tracking-wide text-white/70">
        {portal.journeyNumber ? `Journey ${portal.journeyNumber}` : "Your trip"}
        {portal.dealNumber ? ` · Ref #${portal.dealNumber}` : ""}
      </p>
      <h1 className="font-display mt-1 text-2xl font-bold md:text-3xl">{portal.destinationLabel}</h1>
      {portal.departureDate ? (
        <p className="mt-2 text-sm text-white/85">
          Departure{" "}
          {new Date(portal.departureDate).toLocaleDateString("en-IN", { dateStyle: "medium" })}
          {portal.returnDate
            ? ` · Return ${new Date(portal.returnDate).toLocaleDateString("en-IN", { dateStyle: "medium" })}`
            : ""}
        </p>
      ) : null}
    </header>
  );
}
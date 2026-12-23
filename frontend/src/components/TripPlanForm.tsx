"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getAttributionPayload } from "@/lib/attribution";
import { EMPTY_SITE_CATALOG, submitJourneyInquiry, type SiteCatalog } from "@/lib/api";

const selectClassName =
  "w-full rounded-xl border border-slate-700 bg-ocean/80 px-4 py-3 text-sm text-white transition-colors focus:border-coral focus:outline-none";

const modalInputClassName =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-ocean transition-colors focus:border-coral focus:outline-none";

const emptyCatalog = EMPTY_SITE_CATALOG;

type TripPlanFormProps = {
  catalog?: SiteCatalog;
};

export default function TripPlanForm({ catalog = emptyCatalog }: TripPlanFormProps) {
  const destinations = (catalog.inquiryDestinations ?? []).map((item) => item.name);
  const travelStyles = catalog.travelStyles ?? [];
  const durations = catalog.durations ?? [];

  const [destination, setDestination] = useState(destinations[0] ?? "");
  const [travelStyle, setTravelStyle] = useState(travelStyles[0] ?? "");
  const [duration, setDuration] = useState(durations[0] ?? "");
  const [modalOpen, setModalOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [mounted, setMounted] = useState(false);
  const ignoreBackdropCloseRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && status !== "loading") setModalOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [modalOpen, status]);

  function openDetailsModal() {
    setErrorMessage("");
    setStatus((s) => (s === "success" ? "success" : "idle"));
    ignoreBackdropCloseRef.current = true;
    setModalOpen(true);
    window.setTimeout(() => {
      ignoreBackdropCloseRef.current = false;
    }, 0);
  }

  function closeModal() {
    if (status === "loading") return;
    setModalOpen(false);
    setErrorMessage("");
    setStatus((s) => (s === "success" ? "success" : "idle"));
  }

  function onBackdropPointerDown() {
    if (ignoreBackdropCloseRef.current) return;
    closeModal();
  }

  async function handleEnquirySubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setErrorMessage("");

    try {
      const picked = (catalog.inquiryDestinations ?? []).find((d) => d.name === destination);
      await submitJourneyInquiry({
        destination,
        travelStyle,
        duration,
        fullName,
        email,
        phone,
        notes: notes.trim() || undefined,
        packageSlug: picked?.slug,
        packageLabel: destination,
        tripContext: { source: "homepage" },
        attribution: { ...getAttributionPayload(), channel: "homepage" },
      });
      setStatus("success");
      setModalOpen(false);
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  if (!destinations.length || !travelStyles.length || !durations.length) {
    return (
      <div
        id="plan-journey"
        className="max-w-4xl rounded-3xl border border-white/20 bg-white/10 p-6 text-sm text-slate-300 sm:p-8"
      >
        Journey options are loading. If this persists, check that the API is running.
      </div>
    );
  }

  const modal =
    modalOpen && mounted
      ? createPortal(
          <div
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="journey-inquiry-title"
            onPointerDown={onBackdropPointerDown}
          >
            <div
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl sm:p-8"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="mb-6 flex items-start justify-between gap-3">
                <div>
                  <h2
                    id="journey-inquiry-title"
                    className="text-xl font-bold text-ocean sm:text-2xl"
                  >
                    Tell us about you
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Share your details and we&apos;ll plan around{" "}
                    <span className="font-medium text-ocean">{destination}</span> · {travelStyle} ·{" "}
                    {duration}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={status === "loading"}
                  className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                  aria-label="Close"
                >
                  Close
                </button>
              </div>

              <form onSubmit={handleEnquirySubmit} className="grid grid-cols-1 gap-4">
                <div>
                  <label
                    htmlFor="inquiry-full-name"
                    className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase"
                  >
                    Full name
                  </label>
                  <input
                    id="inquiry-full-name"
                    required
                    autoFocus
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={modalInputClassName}
                  />
                </div>
                <div>
                  <label
                    htmlFor="inquiry-email"
                    className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase"
                  >
                    Email
                  </label>
                  <input
                    id="inquiry-email"
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={modalInputClassName}
                  />
                </div>
                <div>
                  <label
                    htmlFor="inquiry-phone"
                    className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase"
                  >
                    Phone
                  </label>
                  <input
                    id="inquiry-phone"
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={modalInputClassName}
                  />
                </div>
                <div>
                  <label
                    htmlFor="inquiry-notes"
                    className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase"
                  >
                    Anything else for our team?
                  </label>
                  <textarea
                    id="inquiry-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className={modalInputClassName}
                  />
                </div>

                {status === "error" && errorMessage && (
                  <p className="text-sm font-medium text-red-600" role="alert">
                    {errorMessage}
                  </p>
                )}

                <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={status === "loading"}
                    className="rounded-xl border border-slate-200 px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={status === "loading"}
                    className="rounded-xl bg-coral px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-coral/30 hover:bg-coral-hover disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {status === "loading" ? "Sending…" : "Submit enquiry"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <div
        id="plan-journey"
        className="max-w-4xl rounded-3xl border border-white/20 bg-white/10 p-6 shadow-2xl backdrop-blur-xl sm:p-8"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="destination"
              className="mb-2 block text-xs font-semibold tracking-wider text-slate-300 uppercase"
            >
              Package
            </label>
            <select
              id="destination"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className={selectClassName}
            >
              {destinations.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="travel-style"
              className="mb-2 block text-xs font-semibold tracking-wider text-slate-300 uppercase"
            >
              Travel Style
            </label>
            <select
              id="travel-style"
              value={travelStyle}
              onChange={(e) => setTravelStyle(e.target.value)}
              className={selectClassName}
            >
              {travelStyles.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="duration"
              className="mb-2 block text-xs font-semibold tracking-wider text-slate-300 uppercase"
            >
              Duration
            </label>
            <select
              id="duration"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className={selectClassName}
            >
              {durations.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col justify-end gap-2">
            <button
              type="button"
              onClick={openDetailsModal}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-coral px-6 py-3 font-semibold text-white shadow-lg shadow-coral/30 transition-all hover:bg-coral-hover"
            >
              <span>Plan My Journey</span>
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M14 5l7 7m0 0l-7 7m7-7H3"
                />
              </svg>
            </button>
          </div>
        </div>

        {status === "success" && (
          <div className="mt-4 space-y-2" role="status">
            <p className="text-sm font-medium text-emerald-300">
              Thanks — our travel experts will reach out shortly with personalised ideas.
            </p>
            <p className="text-sm text-slate-300">
              Want the full itinerary & booking flow?{" "}
              <Link
                href="/destinations"
                className="font-semibold text-sky-blue underline-offset-2 hover:underline"
              >
                Pick a package →
              </Link>
            </p>
          </div>
        )}
      </div>

      {modal}
    </>
  );
}

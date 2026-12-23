"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { InquiryDestination } from "@/lib/api";
import { getAttributionPayload } from "@/lib/attribution";
import { submitJourneyInquiry } from "@/lib/api";
import {
  inquiryDurationForPlanner,
  inquiryTravelStyleForPlanner,
  buildPlannerTripContext,
  plannerEnquiryNotes,
  resolveInquiryDestinationName,
} from "@/lib/plannerInquiry";
import type { PlannerCandidate, PlannerSlots } from "@/lib/plannerApi";
import { durationLabelForDayCount } from "@/lib/duration";

const inputClassName =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-ocean transition-colors focus:border-coral focus:outline-none";

type Props = {
  open: boolean;
  onClose: () => void;
  slots: PlannerSlots;
  candidates: PlannerCandidate[];
  inquiryDestinations: InquiryDestination[];
  travelStyles: string[];
  durations: string[];
  dayCount?: number;
  onSubmitted?: (inquiryId: string) => void;
};

export default function PlannerTripEnquiryModal({
  open,
  onClose,
  slots,
  candidates,
  inquiryDestinations,
  travelStyles,
  durations,
  dayCount,
  onSubmitted,
}: Props) {
  const [mounted, setMounted] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const ignoreBackdropCloseRef = useRef(false);

  const destination = resolveInquiryDestinationName(slots, candidates, inquiryDestinations);
  const travelStyle = inquiryTravelStyleForPlanner(slots, travelStyles);
  const duration = inquiryDurationForPlanner(slots, durations, dayCount);
  const whereLabel =
    candidates.find((c) => c.packageSlug === slots.packageSlug)?.inquiryName ??
    slots.packageSlug?.replace(/-/g, " ") ??
    "your trip";

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && status !== "loading") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, status, onClose]);

  useEffect(() => {
    if (!open) {
      setStatus("idle");
      setErrorMessage("");
    }
  }, [open]);

  function handleOpen() {
    ignoreBackdropCloseRef.current = true;
    window.setTimeout(() => {
      ignoreBackdropCloseRef.current = false;
    }, 0);
  }

  useEffect(() => {
    if (open) handleOpen();
  }, [open]);

  function onBackdropPointerDown() {
    if (ignoreBackdropCloseRef.current || status === "loading") return;
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!destination) {
      setStatus("error");
      setErrorMessage("Pick a destination from the planner before submitting.");
      return;
    }

    setStatus("loading");
    setErrorMessage("");

    try {
      const result = await submitJourneyInquiry({
        destination,
        travelStyle,
        duration,
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        notes: plannerEnquiryNotes(slots, notes, dayCount),
        packageSlug: slots.packageSlug,
        packageLabel: whereLabel,
        itineraryDayCount: dayCount,
        tripContext: buildPlannerTripContext(slots, notes, dayCount),
        attribution: { ...getAttributionPayload(), channel: "planner" },
      });
      onSubmitted?.(result.id);
      onClose();
    } catch (err) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Could not submit enquiry.");
    }
  }

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="planner-enquiry-title"
      onPointerDown={onBackdropPointerDown}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl sm:p-8"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-start justify-between gap-3">
          <div>
            <h2 id="planner-enquiry-title" className="text-xl font-bold text-ocean sm:text-2xl">
              Create your trip
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Share your details — our experts will follow up with a personalised plan for{" "}
              <span className="font-medium text-ocean">{whereLabel}</span>
              {dayCount ? ` · ${durationLabelForDayCount(dayCount)}` : null}
              {slots.travelers ? ` · ${slots.travelers} travellers` : null}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={status === "loading"}
            className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 disabled:opacity-50"
            aria-label="Close"
          >
            Close
          </button>
        </div>

        <dl className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
          <div>
            <dt className="font-semibold uppercase tracking-wide text-slate-400">Destination</dt>
            <dd className="mt-0.5 font-medium text-ocean">{destination ?? "—"}</dd>
          </div>
          <div>
            <dt className="font-semibold uppercase tracking-wide text-slate-400">Style</dt>
            <dd className="mt-0.5 font-medium text-ocean">{travelStyle}</dd>
          </div>
          <div className="col-span-2">
            <dt className="font-semibold uppercase tracking-wide text-slate-400">Duration band</dt>
            <dd className="mt-0.5 font-medium text-ocean">{duration}</dd>
          </div>
        </dl>

        {!destination ? (
          <p className="mb-4 text-sm text-amber-800" role="alert">
            Choose a destination in chat or on the map first.
          </p>
        ) : null}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4">
          <div>
            <label
              htmlFor="planner-inquiry-name"
              className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase"
            >
              Full name
            </label>
            <input
              id="planner-inquiry-name"
              required
              autoFocus
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClassName}
            />
          </div>
          <div>
            <label
              htmlFor="planner-inquiry-email"
              className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase"
            >
              Email
            </label>
            <input
              id="planner-inquiry-email"
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClassName}
            />
          </div>
          <div>
            <label
              htmlFor="planner-inquiry-phone"
              className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase"
            >
              Phone
            </label>
            <input
              id="planner-inquiry-phone"
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClassName}
            />
          </div>
          <div>
            <label
              htmlFor="planner-inquiry-notes"
              className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase"
            >
              Anything else for our team?
            </label>
            <textarea
              id="planner-inquiry-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClassName}
            />
          </div>

          {status === "error" && errorMessage ? (
            <p className="text-sm font-medium text-red-600" role="alert">{errorMessage}</p>
          ) : null}

          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={status === "loading"}
              className="rounded-xl border border-slate-200 px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={status === "loading" || !destination}
              className="rounded-xl bg-coral px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-coral/30 hover:bg-coral-hover disabled:cursor-not-allowed disabled:opacity-70"
            >
              {status === "loading" ? "Submitting…" : "Submit enquiry"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

"use client";

import ArcticTernOrbitIcon from "@/components/motion/ArcticTernOrbitIcon";
import GlobeEarth from "@/components/motion/GlobeEarth";
import GlobeOrbitRings from "@/components/motion/GlobeOrbitRings";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const STEPS = [
  "Reading your PDF",
  "Extracting day-by-day plan",
  "Mapping hotels & activities",
  "Formatting inclusions & exclusions",
  "Preparing builder draft",
] as const;

type Props = {
  open: boolean;
  title?: string;
};

export default function ItineraryAiGeneratingModal({
  open,
  title = "Generating with AI",
}: Props) {
  const [step, setStep] = useState(0);
  const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPortalRoot(document.body);
  }, []);

  useEffect(() => {
    if (!open) {
      setStep(0);
      return;
    }
    const id = window.setInterval(() => {
      setStep((i) => (i + 1) % STEPS.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open || !portalRoot) return null;

  return createPortal(
    <div
      className="pointer-events-auto fixed inset-0 z-[10000] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-busy="true"
      aria-label={title}
    >
      <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm" aria-hidden />

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-b from-slate-900 via-ocean to-slate-950 px-8 py-10 text-center shadow-2xl shadow-violet-950/50">
        <div
          className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-violet-500/25 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-12 -right-12 h-56 w-56 rounded-full bg-sky-400/20 blur-3xl"
          aria-hidden
        />

        <div className="relative mx-auto h-36 w-36">
          <div className="absolute inset-0 motion-safe:animate-itinerary-ai-globe motion-reduce:animate-none">
            <GlobeEarth className="h-full w-full drop-shadow-[0_0_24px_rgba(56,189,248,0.45)]" />
          </div>
          <GlobeOrbitRings className="motion-safe:animate-hero-globe-drift motion-reduce:animate-none" />
          <div
            className="absolute -right-1 top-2 motion-safe:animate-tern-globe-orbit motion-reduce:animate-none"
            style={{ animationDuration: "6s", animationIterationCount: "infinite" }}
          >
            <ArcticTernOrbitIcon className="h-10 w-10 text-white/90" />
          </div>

          <div className="absolute inset-0 flex items-center justify-center">
            <span className="rounded-full bg-violet-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-white shadow-lg shadow-violet-900/60">
              AI
            </span>
          </div>
        </div>

        <h2 className="mt-6 font-display text-xl font-semibold text-white">{title}</h2>
        <p className="mt-2 text-sm text-sky-100/90">Usually 30–90 seconds for supplier PDFs.</p>

        <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-white/15">
          <div className="animate-itinerary-ai-bar h-full w-1/3 rounded-full bg-gradient-to-r from-violet-400 via-sky-300 to-emerald-300" />
        </div>

        <p
          key={step}
          className="animate-itinerary-ai-fade mt-5 min-h-[1.25rem] text-sm font-medium text-white"
        >
          {STEPS[step]}…
        </p>

        <div className="mt-4 flex justify-center gap-1.5">
          {STEPS.map((label, i) => (
            <span
              key={label}
              className={`h-1.5 w-1.5 rounded-full transition-colors ${
                i === step ? "bg-sky-300" : "bg-white/30"
              }`}
            />
          ))}
        </div>
      </div>
    </div>,
    portalRoot,
  );
}
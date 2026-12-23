"use client";

import { useEffect } from "react";
import { normalizeVirtualTourUrl, virtualTourLabel } from "@/lib/virtualTour";

type Props = {
  title: string;
  tourUrl: string;
  open: boolean;
  onClose: () => void;
};

export default function VirtualTourModal({ title, tourUrl, open, onClose }: Props) {
  const embedUrl = normalizeVirtualTourUrl(tourUrl);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || !embedUrl) return null;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="flex h-[min(92vh,920px)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-stone-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-gold">
              {virtualTourLabel(embedUrl)}
            </p>
            <h3 className="truncate font-[family-name:var(--font-display)] text-base font-semibold text-white sm:text-lg">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/20"
          >
            Close
          </button>
        </div>
        <iframe
          title={title}
          src={embedUrl}
          className="min-h-0 w-full flex-1 border-0 bg-black"
          allow="fullscreen; accelerometer; gyroscope; vr; xr-spatial-tracking"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { mediaSrc } from "@/lib/media";

type Props = {
  title: string;
  images: string[];
  open: boolean;
  onClose: () => void;
  /** Which image to show first when the modal opens. */
  initialIndex?: number;
};

export default function MediaGalleryModal({
  title,
  images,
  open,
  onClose,
  initialIndex = 0,
}: Props) {
  const resolved = images.map((src) => mediaSrc(src)).filter(Boolean);
  const count = resolved.length;

  const clampIndex = useCallback(
    (index: number) => {
      if (count <= 0) return 0;
      return Math.min(Math.max(0, index), count - 1);
    },
    [count],
  );

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(clampIndex(initialIndex));
  }, [open, initialIndex, clampIndex, images]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (count <= 1) return;
      if (e.key === "ArrowLeft") setActiveIndex((i) => clampIndex(i - 1));
      if (e.key === "ArrowRight") setActiveIndex((i) => clampIndex(i + 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, count, clampIndex]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open || !count) return null;

  const src = resolved[activeIndex];
  const showNav = count > 1;

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col bg-black/90"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <h3 className="truncate font-[family-name:var(--font-display)] text-base font-semibold sm:text-lg">
            {title}
          </h3>
          {showNav ? (
            <p className="text-xs text-white/70">
              Photo {activeIndex + 1} of {count}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-white/90 ring-1 ring-white/20 hover:bg-white/10"
        >
          Close
        </button>
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6 pt-2"
        onClick={(e) => e.stopPropagation()}
      >
        {showNav ? (
          <button
            type="button"
            onClick={() => setActiveIndex((i) => clampIndex(i - 1))}
            className="absolute left-2 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-black/50 p-2 text-white ring-1 ring-white/20 hover:bg-black/70 sm:left-4 sm:flex"
            aria-label="Previous photo"
          >
            <span aria-hidden className="text-xl leading-none">
              ‹
            </span>
          </button>
        ) : null}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={`${title} — photo ${activeIndex + 1}`}
          className="max-h-[min(78vh,900px)] max-w-full object-contain"
          draggable={false}
        />

        {showNav ? (
          <button
            type="button"
            onClick={() => setActiveIndex((i) => clampIndex(i + 1))}
            className="absolute right-2 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-black/50 p-2 text-white ring-1 ring-white/20 hover:bg-black/70 sm:right-4 sm:flex"
            aria-label="Next photo"
          >
            <span aria-hidden className="text-xl leading-none">
              ›
            </span>
          </button>
        ) : null}
      </div>

      {showNav ? (
        <div
          className="flex shrink-0 gap-2 overflow-x-auto px-4 pb-4 pt-1"
          onClick={(e) => e.stopPropagation()}
        >
          {resolved.map((thumb, i) => (
            <button
              key={`${thumb}-${i}`}
              type="button"
              onClick={() => setActiveIndex(i)}
              className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg ring-2 transition ${
                i === activeIndex ? "ring-white" : "ring-white/25 opacity-80 hover:opacity-100"
              }`}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === activeIndex ? "true" : undefined}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={thumb}
                alt={`${title} photo ${i + 1}`}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

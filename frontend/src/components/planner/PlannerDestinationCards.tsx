"use client";

import Image from "next/image";
import type { PlannerCandidate } from "@/lib/plannerApi";
import { formatInr } from "@/lib/pricing";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&q=80";

type Props = {
  candidates: PlannerCandidate[];
  highlightedPackageSlug?: string;
  disabled?: boolean;
  onSelect: (candidate: PlannerCandidate) => void;
};

export default function PlannerDestinationCards({
  candidates,
  highlightedPackageSlug,
  disabled,
  onSelect,
}: Props) {
  if (!candidates.length) return null;

  return (
    <div className="space-y-2">
      <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 snap-x snap-mandatory [scrollbar-width:thin]">
        {candidates.map((c) => {
          const active = c.packageSlug === highlightedPackageSlug;
          const title = c.inquiryName || c.title;
          const image = c.image?.trim() || FALLBACK_IMAGE;
          const alt = c.alt?.trim() || title;

          return (
            <article
              key={c.packageSlug}
              className={`group relative flex w-[min(100%,17.5rem)] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition-all motion-safe:hover:-translate-y-0.5 motion-safe:hover:shadow-lg ${
                active
                  ? "border-coral ring-2 ring-coral/30"
                  : "border-slate-200/90 hover:border-sky-200"
              }`}
            >
              <div className="relative h-36 w-full overflow-hidden">
                <Image
                  src={image}
                  alt={alt}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                  sizes="280px"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ocean/80 via-ocean/10 to-transparent" />
                {c.region ? (
                  <span className="absolute left-3 top-3 max-w-[85%] truncate rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-ocean backdrop-blur-sm">
                    {c.region}
                  </span>
                ) : null}
                {c.mapPin ? (
                  <span
                    className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-coral/95 text-xs text-white shadow-md"
                    title="On map"
                    aria-hidden
                  >
                    📍
                  </span>
                ) : null}
                <div className="absolute bottom-0 left-0 right-0 p-3">
                  <h3 className="font-display text-lg font-semibold leading-tight text-white drop-shadow-sm">
                    {title}
                  </h3>
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-2 p-3">
                {c.highlights ? (
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">{c.highlights}</p>
                ) : null}

                {c.reasons?.length ? (
                  <div className="flex flex-wrap gap-1">
                    {c.reasons.slice(0, 2).map((reason) => (
                      <span
                        key={reason}
                        className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-medium text-sky-900"
                      >
                        {reason}
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                  <span className="text-[11px] font-semibold text-slate-500">
                    {c.packagePrice
                      ? `From ${formatInr(c.packagePrice)}`
                      : c.itineraryDayCount
                        ? `${c.itineraryDayCount} days`
                        : "Tailored"}
                  </span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelect(c)}
                    className="rounded-full bg-ocean px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-ocean/90 disabled:opacity-50"
                  >
                    Choose
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

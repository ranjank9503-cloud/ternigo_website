"use client";

import RevealInView from "@/components/motion/RevealInView";
import { useCallback, useEffect, useState } from "react";

export type HomeTestimonial = {
  quote: string;
  name: string;
  trip: string;
};

type Props = {
  items: HomeTestimonial[];
  intervalMs?: number;
};

export default function HomeTestimonialCarousel({ items, intervalMs = 6000 }: Props) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mq.matches);
    const onChange = () => setReduceMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const count = items.length;

  const goTo = useCallback(
    (index: number) => {
      if (count === 0) return;
      setActive(((index % count) + count) % count);
    },
    [count],
  );

  const goNext = useCallback(() => goTo(active + 1), [active, goTo]);
  const goPrev = useCallback(() => goTo(active - 1), [active, goTo]);

  useEffect(() => {
    if (reduceMotion || paused || count <= 1) return;
    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % count);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [reduceMotion, paused, count, intervalMs]);

  if (count === 0) return null;

  if (reduceMotion) {
    return (
      <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
        {items.map((item) => (
          <TestimonialCard key={item.name} item={item} />
        ))}
      </div>
    );
  }

  return (
    <RevealInView className="mx-auto max-w-3xl">
      <div
        className="relative"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
      >
        <div
          className="relative min-h-[280px] sm:min-h-[240px]"
          aria-live="polite"
          aria-atomic="true"
        >
          {items.map((item, index) => {
            const isActive = index === active;
            return (
              <figure
                key={item.name}
                className={`absolute inset-0 flex flex-col rounded-2xl border border-slate-200 bg-arctic p-8 shadow-sm transition-all duration-700 ease-out motion-safe:will-change-[opacity,transform] ${
                  isActive
                    ? "pointer-events-auto z-10 translate-x-0 opacity-100"
                    : "pointer-events-none z-0 translate-x-6 opacity-0"
                }`}
                aria-hidden={!isActive}
              >
                <blockquote className="flex-1 text-center text-base leading-relaxed text-slate-700 sm:text-lg">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-8 border-t border-slate-200/80 pt-5 text-center">
                  <p className="font-semibold text-ocean">{item.name}</p>
                  <p className="mt-1 text-xs text-slate-500">{item.trip}</p>
                </figcaption>
              </figure>
            );
          })}
        </div>

        <div className="mt-8 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={goPrev}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-ocean shadow-sm transition-colors hover:border-sky-blue/40 hover:text-sky-blue"
            aria-label="Previous testimonial"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <div className="flex gap-2" role="tablist" aria-label="Testimonials">
            {items.map((item, index) => (
              <button
                key={item.name}
                type="button"
                role="tab"
                aria-selected={index === active}
                aria-label={`Show review from ${item.name}`}
                onClick={() => goTo(index)}
                className={`h-2.5 rounded-full transition-all duration-300 ${
                  index === active
                    ? "w-8 bg-coral"
                    : "w-2.5 bg-slate-300 hover:bg-sky-blue/60"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={goNext}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-ocean shadow-sm transition-colors hover:border-sky-blue/40 hover:text-sky-blue"
            aria-label="Next testimonial"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </RevealInView>
  );
}

function TestimonialCard({ item }: { item: HomeTestimonial }) {
  return (
    <figure className="flex h-full flex-col rounded-2xl border border-slate-200 bg-arctic p-6 shadow-sm">
      <blockquote className="flex-1 text-sm leading-relaxed text-slate-700">
        &ldquo;{item.quote}&rdquo;
      </blockquote>
      <figcaption className="mt-6 border-t border-slate-200/80 pt-4">
        <p className="font-semibold text-ocean">{item.name}</p>
        <p className="text-xs text-slate-500">{item.trip}</p>
      </figcaption>
    </figure>
  );
}

"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

type RevealInViewProps = {
  children: ReactNode;
  className?: string;
  delayMs?: number;
  durationMs?: number;
};

function elementInViewport(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  return rect.top < window.innerHeight * 0.95 && rect.bottom > 0;
}

export default function RevealInView({
  children,
  className = "",
  delayMs = 0,
  durationMs = 600,
}: RevealInViewProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useLayoutEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mq.matches);
    if (mq.matches) {
      setRevealed(true);
      return;
    }
    const el = ref.current;
    if (el && elementInViewport(el)) {
      setRevealed(true);
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotionChange = () => {
      setReduceMotion(mq.matches);
      if (mq.matches) setRevealed(true);
    };
    mq.addEventListener("change", onMotionChange);

    if (reduceMotion || revealed) {
      return () => mq.removeEventListener("change", onMotionChange);
    }

    const el = ref.current;
    if (!el) {
      return () => mq.removeEventListener("change", onMotionChange);
    }

    const reveal = () => setRevealed(true);

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          reveal();
          observer.disconnect();
        }
      },
      { threshold: 0.05, rootMargin: "0px 0px 10% 0px" },
    );
    observer.observe(el);

    const failSafe = window.setTimeout(reveal, 800);

    return () => {
      mq.removeEventListener("change", onMotionChange);
      window.clearTimeout(failSafe);
      observer.disconnect();
    };
  }, [reduceMotion, revealed]);

  const animate =
    !reduceMotion && revealed ? "motion-safe:animate-fade-in-up" : "";

  return (
    <div
      ref={ref}
      className={`opacity-100 ${animate} ${className}`}
      style={
        !reduceMotion && revealed
          ? {
              animationDelay: `${delayMs}ms`,
              animationDuration: `${durationMs}ms`,
            }
          : undefined
      }
    >
      {children}
    </div>
  );
}

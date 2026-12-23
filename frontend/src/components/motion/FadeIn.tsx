"use client";

import type { ReactNode } from "react";

type FadeInProps = {
  children: ReactNode;
  className?: string;
  delayMs?: number;
  durationMs?: number;
};

export default function FadeIn({
  children,
  className = "",
  delayMs = 0,
  durationMs = 550,
}: FadeInProps) {
  return (
    <div
      className={`motion-safe:animate-fade-in-up motion-reduce:opacity-100 ${className}`}
      style={{
        animationDelay: `${delayMs}ms`,
        animationDuration: `${durationMs}ms`,
      }}
    >
      {children}
    </div>
  );
}

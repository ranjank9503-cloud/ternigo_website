"use client";

import Image from "next/image";
import { TERNIGO_LOGO_FULL_LIGHT_SRC } from "@/lib/brandAssets";
import { useEffect, useState } from "react";

const STATUS_LINES = [
  "Curating destinations and stays",
  "Building your day-by-day view",
  "Connecting you with travel experts",
] as const;

const MESSAGE_INTERVAL_MS = 1100;

type Props = {
  animate: boolean;
};

function SplashCompass({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 88 88"
      className={`text-white ${className}`}
      aria-hidden
    >
      <circle cx="44" cy="44" r="38" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
      <circle
        cx="44"
        cy="44"
        r="30"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.06"
        strokeWidth="0.75"
        strokeDasharray="2 5"
      />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <line
          key={deg}
          x1="44"
          y1="10"
          x2="44"
          y2={deg % 90 === 0 ? "16" : "13"}
          stroke="currentColor"
          strokeOpacity={deg % 90 === 0 ? "0.35" : "0.18"}
          strokeWidth={deg % 90 === 0 ? "1" : "0.75"}
          transform={`rotate(${deg} 44 44)`}
        />
      ))}
      <g className="motion-safe:animate-splash-compass-needle motion-reduce:animate-none" style={{ transformOrigin: "44px 44px" }}>
        <path d="M44 18 L47.5 44 L44 40 L40.5 44 Z" fill="#ff6b4a" />
        <path d="M44 70 L40.5 44 L44 48 L47.5 44 Z" fill="currentColor" fillOpacity="0.35" />
      </g>
      <circle cx="44" cy="44" r="2.5" fill="currentColor" fillOpacity="0.85" />
    </svg>
  );
}

export default function TravelSplashScreen({ animate }: Props) {
  const [lineIndex, setLineIndex] = useState(0);

  useEffect(() => {
    if (!animate) return;
    const id = window.setInterval(() => {
      setLineIndex((i) => (i + 1) % STATUS_LINES.length);
    }, MESSAGE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [animate]);

  return (
    <div className="flex w-full max-w-md flex-col items-center text-center">
      <SplashCompass className="mb-8 h-16 w-16 opacity-90 sm:h-[4.5rem] sm:w-[4.5rem]" />

      <div className="animate-ternigo-loader-wordmark motion-reduce:opacity-100">
        <Image
          src={TERNIGO_LOGO_FULL_LIGHT_SRC}
          alt="Ternigo"
          width={220}
          height={48}
          className="mx-auto h-9 w-auto sm:h-11"
          priority
        />
      </div>

      <div className="mt-10 w-full max-w-[17rem]">
        <div className="h-0.5 overflow-hidden rounded-full bg-white/10">
          <div
            className={
              animate
                ? "h-full w-full origin-left scale-x-0 bg-gradient-to-r from-sky-400/90 via-sky-300/80 to-coral/90 motion-safe:animate-splash-progress motion-reduce:scale-x-100"
                : "h-full w-full bg-gradient-to-r from-sky-400/90 to-coral/90"
            }
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={animate ? undefined : 100}
            aria-label="Loading"
          />
        </div>
      </div>

      <p
        key={lineIndex}
        className="mt-6 min-h-[2.5rem] max-w-xs text-sm leading-relaxed text-slate-400 motion-safe:animate-fade-in sm:text-[0.9375rem]"
      >
        {STATUS_LINES[lineIndex]}
      </p>
    </div>
  );
}

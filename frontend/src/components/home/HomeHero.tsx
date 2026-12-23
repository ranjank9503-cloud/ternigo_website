"use client";

import FadeIn from "@/components/motion/FadeIn";
import TripPlanForm from "@/components/TripPlanForm";
import type { SiteCatalog } from "@/lib/api";

type HomeHeroProps = {
  catalog: SiteCatalog;
};

export default function HomeHero({ catalog }: HomeHeroProps) {
  return (
    <section className="relative flex min-h-screen items-center overflow-hidden bg-ocean-dark pt-28 pb-20 text-white">
      <div
        className="absolute inset-0 z-0 overflow-hidden bg-cover bg-center opacity-30 motion-safe:animate-hero-ken-burns"
        style={{
          backgroundImage:
            "url('https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80')",
        }}
      />
      <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-t from-ocean-dark via-ocean-dark/60 to-transparent" />

      <div
        className="pointer-events-none absolute -top-24 -left-24 z-0 h-80 w-80 rounded-full bg-sky-blue/20 blur-3xl motion-safe:animate-float-slow"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute top-1/3 -right-16 z-0 h-72 w-72 rounded-full bg-coral/15 blur-3xl motion-safe:animate-float-slow-reverse"
        aria-hidden
      />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-6 pt-12">
        <FadeIn delayMs={80} durationMs={700}>
          <span className="mb-6 inline-block rounded-full border border-sky-blue/30 bg-sky-blue/10 px-4 py-1.5 text-xs font-semibold tracking-wider text-sky-blue uppercase backdrop-blur-sm">
            Explore Beyond The Ordinary
          </span>
        </FadeIn>

        <FadeIn delayMs={180} durationMs={750}>
          <h1 className="mb-6 text-5xl leading-tight font-extrabold tracking-tight text-white sm:text-6xl lg:text-7xl">
            Explore Beyond. <br />
            <span className="block whitespace-nowrap bg-gradient-to-r from-sky-blue via-cyan-300 to-coral bg-[length:200%_auto] bg-clip-text pr-1 pb-0.5 text-[length:clamp(1.65rem,5.8vw,4.5rem)] text-transparent motion-safe:animate-gradient-flow">
              Your Journey. Your Way.
            </span>
          </h1>
        </FadeIn>

        <FadeIn delayMs={300} durationMs={700}>
          <p className="mb-10 max-w-2xl text-lg leading-relaxed text-slate-300 sm:text-xl">
            Personalised journeys, thoughtfully planned around you. The convenience of smart
            technology combined with the confidence of travel experts.
          </p>
        </FadeIn>

        <FadeIn delayMs={420} durationMs={700}>
          <TripPlanForm catalog={catalog} />
        </FadeIn>
      </div>

      <a
        href="#why-ternigo"
        className="absolute bottom-8 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2 text-sky-blue/80 transition-colors hover:text-sky-blue"
        aria-label="Scroll to learn more"
      >
        <span className="text-[10px] font-semibold tracking-[0.2em] uppercase">Discover</span>
        <svg
          className="h-5 w-5 motion-safe:animate-scroll-cue"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </a>
    </section>
  );
}

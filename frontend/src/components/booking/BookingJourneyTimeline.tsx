import { TRAVELER_JOURNEY_STEPS } from "@/lib/travelerTripJourney";

type Props = {
  /** Step in progress (0–3). Values ≥ step count mean all steps complete. */
  activeStep: number;
  variant?: "full" | "compact";
  className?: string;
};

export default function BookingJourneyTimeline({
  activeStep,
  variant = "full",
  className = "",
}: Props) {
  const steps = TRAVELER_JOURNEY_STEPS;
  const clampedActive = Math.min(Math.max(activeStep, 0), steps.length);

  if (variant === "compact") {
    const current = steps[Math.min(clampedActive, steps.length - 1)];
    const stepNumber = Math.min(clampedActive + 1, steps.length);
    const allDone = clampedActive >= steps.length;
    return (
      <div
        className={`rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-left ${className}`}
        aria-label="Trip progress"
      >
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          What happens next
        </p>
        <p className="mt-1 text-sm font-semibold text-ocean">
          {allDone ? "Trip confirmed" : `Step ${stepNumber} of ${steps.length}: ${current.title}`}
        </p>
        {!allDone ? (
          <p className="mt-0.5 text-xs text-slate-600">{current.description}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-slate-100 bg-white p-6 text-left shadow-sm ${className}`}
      aria-label="What happens next"
    >
      <h2 className="text-sm font-bold tracking-wider text-slate-500 uppercase">
        What happens next
      </h2>
      <ol className="mt-5 space-y-0">
        {steps.map((step, index) => {
          const done = index < clampedActive;
          const current = index === clampedActive && clampedActive < steps.length;
          const upcoming = index > clampedActive;
          return (
            <li key={step.title} className="relative flex gap-4 pb-6 last:pb-0">
              {index < steps.length - 1 ? (
                <span
                  className={`absolute left-[15px] top-8 h-[calc(100%-1rem)] w-0.5 ${
                    done ? "bg-emerald-400" : "bg-slate-200"
                  }`}
                  aria-hidden
                />
              ) : null}
              <span
                className={`relative z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  done
                    ? "bg-emerald-500 text-white"
                    : current
                      ? "bg-coral text-white ring-4 ring-coral/20"
                      : "border-2 border-slate-200 bg-white text-slate-400"
                }`}
                aria-current={current ? "step" : undefined}
              >
                {done ? (
                  <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                ) : (
                  index + 1
                )}
              </span>
              <div className={upcoming ? "opacity-60" : ""}>
                <p
                  className={`text-sm font-semibold ${
                    current ? "text-coral" : done ? "text-emerald-800" : "text-ocean"
                  }`}
                >
                  {step.title}
                  {current ? (
                    <span className="ml-2 rounded-full bg-coral/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-coral">
                      Now
                    </span>
                  ) : null}
                </p>
                <p className="mt-0.5 text-sm text-slate-600">{step.description}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

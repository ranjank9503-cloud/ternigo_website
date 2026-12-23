const steps = [
  { id: 1, label: "Customise itinerary" },
  { id: 2, label: "Trip details" },
  { id: 3, label: "Booking" },
];

type BookingStepperProps = {
  currentStep: number;
};

export default function BookingStepper({ currentStep }: BookingStepperProps) {
  const progress =
    steps.length > 1 ? ((currentStep - 1) / (steps.length - 1)) * 100 : 0;

  return (
    <nav aria-label="Booking progress" className="mb-10 sm:mb-12">
      <ol className="mx-auto flex max-w-2xl items-start justify-between gap-2">
        {steps.map((step) => {
          const active = step.id === currentStep;
          const done = step.id < currentStep;
          return (
            <li key={step.id} className="flex min-w-0 flex-1 flex-col items-center text-center">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                  active
                    ? "bg-forest text-white shadow-md shadow-forest/25"
                    : done
                      ? "bg-forest/15 text-forest"
                      : "bg-stone-200/80 text-stone-500"
                }`}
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
                  step.id
                )}
              </span>
              <span
                className={`mt-2 hidden text-[10px] font-semibold tracking-[0.12em] uppercase sm:block ${
                  active ? "text-forest" : done ? "text-forest/80" : "text-stone-400"
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="relative mt-6 h-0.5 overflow-hidden rounded-full bg-stone-200">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-forest transition-[width] duration-500 ease-out"
          style={{ width: `${progress}%` }}
          aria-hidden
        />
      </div>
    </nav>
  );
}

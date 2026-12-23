"use client";

export type DestinationScopeFilter = "all" | "Domestic" | "International";

const OPTIONS: { value: DestinationScopeFilter; label: string }[] = [
  { value: "all", label: "All destinations" },
  { value: "Domestic", label: "Domestic" },
  { value: "International", label: "International" },
];

type DestinationScopeFilterChipsProps = {
  value: DestinationScopeFilter;
  onChange: (value: DestinationScopeFilter) => void;
};

export function matchesDestinationScope(
  destinationType: "Domestic" | "International" | undefined,
  filter: DestinationScopeFilter,
): boolean {
  if (filter === "all") return true;
  return destinationType === filter;
}

export default function DestinationScopeFilterChips({
  value,
  onChange,
}: DestinationScopeFilterChipsProps) {
  return (
    <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Filter by destination scope">
      {OPTIONS.map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              selected
                ? "bg-ocean text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-ocean"
            }`}
            aria-pressed={selected}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

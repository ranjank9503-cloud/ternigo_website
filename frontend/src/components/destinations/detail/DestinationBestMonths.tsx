import { MONTH_OPTIONS } from "@/lib/destinationProfileDefaults";

type Props = {
  months: string[];
};

export default function DestinationBestMonths({ months }: Props) {
  if (!months.length) return null;
  const selected = new Set(months);

  return (
    <div className="mt-6">
      <p className="mb-3 text-xs font-bold uppercase tracking-wider text-sky-blue">Best time to visit</p>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
        {MONTH_OPTIONS.map((month) => {
          const active = selected.has(month);
          return (
            <div
              key={month}
              className={`rounded-xl px-2 py-2 text-center text-xs font-semibold ${
                active
                  ? "bg-coral text-white shadow-sm shadow-coral/30"
                  : "border border-slate-100 bg-arctic text-slate-400"
              }`}
            >
              {month.slice(0, 3)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

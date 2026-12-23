import type { PlannerSlots } from "@/lib/plannerApi";
import { BUDGET_LABELS } from "@/components/planner/plannerLabels";

type Props = {
  slots: PlannerSlots;
  onCreateTrip?: () => void;
  canCreate: boolean;
  createPending?: boolean;
};

function Chip({ label, value }: { label: string; value?: string }) {
  return (
    <div
      className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
        value
          ? "border-coral/40 bg-coral/10 text-ocean"
          : "border-slate-200 bg-white text-slate-400"
      }`}
    >
      <span className="text-slate-500">{label}</span>
      {value ? <span className="ml-1 text-ocean">{value}</span> : null}
    </div>
  );
}

export default function PlannerSlotBar({ slots, onCreateTrip, canCreate, createPending }: Props) {
  const where = slots.packageSlug
    ? slots.packageSlug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
    : slots.vibeId
      ? "Narrowing…"
      : undefined;
  const when = slots.month ?? slots.durationLabel ?? (slots.dayCount ? `${slots.dayCount} days` : undefined);
  const who = slots.travelers ? `${slots.travelers} travellers` : undefined;
  const budget = slots.budgetBand ? BUDGET_LABELS[slots.budgetBand] : undefined;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Chip label="Where" value={where} />
        <Chip label="When" value={when} />
        <Chip label="Who" value={who} />
        <Chip label="Budget" value={budget} />
      </div>
      {canCreate ? (
        <button
          type="button"
          disabled={createPending}
          onClick={() => onCreateTrip?.()}
          className="rounded-full bg-ocean px-4 py-2 text-xs font-semibold text-white hover:bg-ocean-light disabled:opacity-60"
        >
          {createPending ? "Creating…" : "Create a trip"}
        </button>
      ) : (
        <span className="text-xs text-slate-400">Trip planning</span>
      )}
    </div>
  );
}

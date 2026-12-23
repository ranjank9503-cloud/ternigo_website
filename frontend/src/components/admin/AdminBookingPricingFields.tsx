"use client";

type Props = {
  packagePrice: string;
  estimatedTotal: string;
  onPackagePriceChange: (value: string) => void;
  onEstimatedTotalChange: (value: string) => void;
  compact?: boolean;
};

export function parseInrInput(raw: string): number | undefined {
  const cleaned = raw.replace(/[^\d]/g, "");
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : undefined;
}

export default function AdminBookingPricingFields({
  packagePrice,
  estimatedTotal,
  onPackagePriceChange,
  onEstimatedTotalChange,
  compact,
}: Props) {
  const wrapper = compact
    ? "space-y-3"
    : "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm";

  return (
    <div className={wrapper}>
      {!compact ? (
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-ocean">Pricing</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Package price is the trip total for all travellers. Quoted price is shown to the customer
            — enter it manually (it is not calculated from package price).
          </p>
        </div>
      ) : null}
      <div className={`grid gap-3 ${compact ? "" : "sm:grid-cols-2"}`}>
        <label className="block text-xs text-slate-600">
          Package price (INR)
          <input
            type="text"
            inputMode="numeric"
            value={packagePrice}
            onChange={(e) => onPackagePriceChange(e.target.value)}
            placeholder="Total for all travellers"
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="block text-xs text-slate-600">
          Quoted price (INR)
          <input
            type="text"
            inputMode="numeric"
            value={estimatedTotal}
            onChange={(e) => onEstimatedTotalChange(e.target.value)}
            placeholder="Customer-facing quote"
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
      </div>
    </div>
  );
}

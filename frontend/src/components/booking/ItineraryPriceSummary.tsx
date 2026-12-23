import type { ItineraryDay } from "@/lib/api";
import type { PackagePriceBasis } from "@/lib/packageCatalogMeta";
import { packagePriceBasisShort } from "@/lib/packageCatalogMeta";
import { computeItineraryTotal, formatInr } from "@/lib/pricing";

type Props = {
  packagePrice?: number;
  days: ItineraryDay[];
  /** When set, shown as the sidebar / quote total (e.g. agent-updated estimate). */
  quotedTotal?: number;
  compact?: boolean;
  variant?: "default" | "sidebar";
  travelers?: number;
  packagePriceBasis?: PackagePriceBasis;
  packageUnitPrice?: number;
  partyPricingConfirmed?: boolean;
  packagePriceIsPartyTotal?: boolean;
  /** Customer PDF / print — show quoted price only, no breakdown. */
  quoteOnly?: boolean;
  onContinue?: () => void;
  continueDisabled?: boolean;
  continueLabel?: string;
};

export default function ItineraryPriceSummary({
  packagePrice,
  days,
  quotedTotal,
  compact,
  variant = "default",
  travelers = 1,
  packagePriceBasis,
  packageUnitPrice,
  partyPricingConfirmed,
  packagePriceIsPartyTotal,
  quoteOnly = false,
  onContinue,
  continueDisabled,
  continueLabel = "Review & book",
}: Props) {
  const { base, addOns, upgrades, total, addOnLines, upgradeLines } = computeItineraryTotal(
    packagePrice,
    days,
    { packagePriceBasis, travelers, partyPricingConfirmed, packagePriceIsPartyTotal },
  );
  const perPersonQuote =
    packagePriceBasis === "single" && partyPricingConfirmed === false && total > 0;
  const unitPrice =
    packageUnitPrice ??
    (typeof packagePrice === "number" && packagePrice > 0 ? packagePrice : 0);
  const displayTotal =
    quotedTotal != null && quotedTotal > 0 ? Math.round(quotedTotal) : total;
  const hasQuoteOverride = quotedTotal != null && quotedTotal > 0;
  if (base <= 0 && addOns <= 0 && upgrades <= 0 && !hasQuoteOverride && variant !== "sidebar")
    return null;

  if (variant === "sidebar") {
    const hasPrice = displayTotal > 0;
    if (quoteOnly && hasQuoteOverride && hasPrice) {
      return (
        <div className="rounded-2xl border border-forest/20 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-stone-500">
            Quoted price
          </h3>
          <p className="price-amount-xl mt-2 text-forest">{formatInr(displayTotal)}</p>
          <p className="mt-3 text-xs leading-relaxed text-stone-500">
            Final amount confirmed by Ternigo after availability check. Prices in INR.
          </p>
        </div>
      );
    }
    return (
      <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm">
        <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold text-forest">
          Price summary
        </h3>
        {hasPrice ? (
          <dl className="mt-4 space-y-2.5 text-sm text-stone-600">
            {hasQuoteOverride ? (
              <>
                <div className="flex justify-between gap-4">
                  <dt className="font-semibold text-stone-800">Quoted price</dt>
                  <dd className="price-amount-xl text-forest">{formatInr(displayTotal)}</dd>
                </div>
              </>
            ) : (
              <>
            {base > 0 ? (
              <div className="flex justify-between gap-4">
                <dt>
                  Package price
                  <span className="mt-0.5 block text-[11px] font-normal text-stone-500">
                    {packagePriceIsPartyTotal
                      ? `Total for ${travelers} traveller${travelers === 1 ? "" : "s"}`
                      : packagePriceBasisShort(packagePriceBasis)}
                    {!packagePriceIsPartyTotal &&
                    packagePriceBasis === "single" &&
                    !perPersonQuote &&
                    travelers > 1 &&
                    unitPrice > 0
                      ? ` · ${formatInr(unitPrice)} × ${travelers}`
                      : null}
                  </span>
                </dt>
                <dd className="font-medium text-stone-800">{formatInr(base)}</dd>
              </div>
            ) : null}
            {addOnLines.length > 0
              ? addOnLines.map((line) => (
                  <div key={`addon-${line.title}`} className="flex justify-between gap-4 text-xs">
                    <dt className="text-stone-500">{line.title}</dt>
                    <dd className="font-medium text-stone-800">+ {formatInr(line.amount)}</dd>
                  </div>
                ))
              : addOns > 0 ? (
                  <div className="flex justify-between gap-4">
                    <dt>Tours &amp; add-ons</dt>
                    <dd className="font-medium text-stone-800">+ {formatInr(addOns)}</dd>
                  </div>
                ) : null}
            {upgradeLines.length > 0
              ? upgradeLines.map((line) => (
                  <div key={`up-${line.title}`} className="flex justify-between gap-4 text-xs">
                    <dt className="text-stone-500">{line.title}</dt>
                    <dd className="font-medium text-stone-800">+ {formatInr(line.amount)}</dd>
                  </div>
                ))
              : upgrades > 0 ? (
                  <div className="flex justify-between gap-4">
                    <dt>Room upgrades</dt>
                    <dd className="font-medium text-stone-800">+ {formatInr(upgrades)}</dd>
                  </div>
                ) : null}
            <div className="flex justify-between gap-4 border-t border-stone-100 pt-3">
              <dt className="font-semibold text-stone-800">
                {perPersonQuote ? "From (1 person)" : "Total"}
              </dt>
              <dd className="price-amount-xl text-forest">{formatInr(displayTotal)}</dd>
            </div>
              </>
            )}
          </dl>
        ) : (
          <p className="mt-3 text-sm text-stone-500">
            We&apos;ll confirm your quote after you submit — pricing depends on dates and
            availability.
          </p>
        )}
        {hasPrice && hasQuoteOverride ? (
          <p className="mt-2 text-xs text-stone-500">
            Final amount confirmed by Ternigo after availability check.
          </p>
        ) : null}
        {hasQuoteOverride ? null : perPersonQuote ? (
          <p className="mt-2 text-xs text-stone-500">
            Priced per person — total updates after you confirm travellers on the next step.
          </p>
        ) : travelers > 0 && !packagePriceIsPartyTotal ? (
          <p className="mt-2 text-xs text-stone-500">
            {packagePriceBasis === "single"
              ? `Estimated for ${travelers} traveller${travelers === 1 ? "" : "s"} at per-person rate`
              : packagePriceBasis === "couple"
                ? `Estimated for ${travelers} traveller${travelers === 1 ? "" : "s"} (package priced for 2 guests)`
                : `Estimated for ${travelers} traveller${travelers === 1 ? "" : "s"}`}
          </p>
        ) : null}
        {onContinue ? (
          <button
            type="button"
            disabled={continueDisabled}
            onClick={onContinue}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 py-3.5 text-sm font-semibold text-white shadow-md shadow-forest/20 transition hover:bg-forest-light disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg className="h-4 w-4 opacity-90" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
              <path
                fillRule="evenodd"
                d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                clipRule="evenodd"
              />
            </svg>
            {continueLabel}
          </button>
        ) : null}
        <p className="mt-4 flex items-start gap-2 text-[11px] leading-snug text-stone-500">
          <span className="mt-0.5 text-forest" aria-hidden>✓</span>
          No payment yet — submit first, then we confirm availability and send a quote or payment
          link.
        </p>
      </div>
    );
  }

  return (
    <div
      className={
        compact
          ? "rounded-xl border border-emerald-100 bg-emerald-50/80 px-4 py-3 text-sm"
          : "rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white px-5 py-4 shadow-sm"
      }
    >
      <p className="text-xs font-bold uppercase tracking-wider text-emerald-900">
        Estimated price
      </p>
      <dl className={`mt-2 space-y-1 ${compact ? "text-sm" : ""}`}>
        {base > 0 ? (
          <div className="flex justify-between gap-4 text-slate-700">
            <dt>
              Package
              <span className="mt-0.5 block text-[10px] font-normal text-slate-500">
                {packagePriceBasisShort(packagePriceBasis)}
              </span>
            </dt>
            <dd className="font-semibold text-ocean">{formatInr(base)}</dd>
          </div>
        ) : null}
        {addOns > 0 ? (
          <div className="flex justify-between gap-4 text-slate-700">
            <dt>Selected add-ons</dt>
            <dd className="font-semibold text-coral">+ {formatInr(addOns)}</dd>
          </div>
        ) : null}
        {total > 0 || hasQuoteOverride ? (
          <div className="flex justify-between gap-4 border-t border-emerald-200/80 pt-2 text-base">
            <dt className="font-bold text-ocean">Total</dt>
            <dd className="price-amount-lg text-ocean">{formatInr(displayTotal)}</dd>
          </div>
        ) : null}
      </dl>
      <p className="mt-2 text-[10px] leading-snug text-slate-500">
        Indicative quote in INR. Final amount confirmed by Ternigo after availability check.
      </p>
    </div>
  );
}

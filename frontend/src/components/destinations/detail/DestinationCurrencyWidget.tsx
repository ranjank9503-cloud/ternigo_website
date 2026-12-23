"use client";

import {
  fetchInrToCurrencyRate,
  formatForeignCurrency,
  isSupportedCalculatorCurrency,
  normalizeCurrencyCode,
} from "@/lib/inrExchangeRate";
import { useEffect, useState } from "react";

type Props = {
  currencyCode: string;
};

export default function DestinationCurrencyWidget({ currencyCode }: Props) {
  const code = normalizeCurrencyCode(currencyCode);
  const [inrAmount, setInrAmount] = useState("10000");
  const [rate, setRate] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isSupportedCalculatorCurrency(code)) return;

    let cancelled = false;
    setLoading(true);
    setError("");
    setRate(null);

    fetchInrToCurrencyRate(code)
      .then((r) => {
        if (!cancelled) setRate(r);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load rate");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [code]);

  if (!isSupportedCalculatorCurrency(code)) return null;

  const inr = Number.parseFloat(inrAmount.replace(/,/g, ""));
  const converted =
    rate !== null && Number.isFinite(inr) && inr > 0 ? formatForeignCurrency(inr * rate, code) : "—";

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wider text-sky-blue">Currency calculator</p>
      <p className="mt-1 text-xs text-slate-500">Indicative rate — not for payment.</p>
      <label className="mt-3 block text-xs font-medium text-slate-600">
        Amount in INR
        <input
          type="number"
          min={0}
          value={inrAmount}
          onChange={(e) => setInrAmount(e.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-ocean"
        />
      </label>
      <p className="mt-3 text-sm text-slate-600">
        ≈ <span className="text-lg font-bold text-ocean">{loading ? "…" : converted}</span>
        {rate ? (
          <span className="block text-xs text-slate-400">
            1 INR ≈ {rate.toFixed(4)} {code}
          </span>
        ) : null}
        {loading ? <span className="block text-xs text-slate-400">Loading rate…</span> : null}
        {error ? <span className="block text-xs text-amber-700">{error}</span> : null}
      </p>
    </div>
  );
}

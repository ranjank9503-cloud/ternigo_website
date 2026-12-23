const FRANKFURTER_LATEST = "https://api.frankfurter.dev/v1/latest";
const ER_API_INR_LATEST = "https://open.er-api.com/v6/latest/INR";

export function normalizeCurrencyCode(raw: string): string {
  return raw.trim().toUpperCase().slice(0, 3);
}

export function isSupportedCalculatorCurrency(code: string): boolean {
  return /^[A-Z]{3}$/.test(code) && code !== "INR";
}

/** Indicative INR → foreign rate (1 INR buys this many units of `code`). */
export async function fetchInrToCurrencyRate(currencyCode: string): Promise<number> {
  const code = normalizeCurrencyCode(currencyCode);
  if (!isSupportedCalculatorCurrency(code)) {
    throw new Error("Invalid currency code");
  }

  try {
    const res = await fetch(`${FRANKFURTER_LATEST}?from=INR&to=${encodeURIComponent(code)}`);
    if (res.ok) {
      const data = (await res.json()) as { rates?: Record<string, number> };
      const rate = data.rates?.[code];
      if (typeof rate === "number" && rate > 0) return rate;
    }
  } catch {
    // try fallback provider
  }

  const res = await fetch(ER_API_INR_LATEST);
  if (!res.ok) throw new Error("Could not load rate");
  const data = (await res.json()) as { result?: string; rates?: Record<string, number> };
  if (data.result !== "success") throw new Error("Rate unavailable");
  const rate = data.rates?.[code];
  if (typeof rate !== "number" || rate <= 0) throw new Error("Rate unavailable");
  return rate;
}

export function formatForeignCurrency(amount: number, code: string): string {
  const zeroDecimal = new Set(["IDR", "VND", "JPY", "KRW"]);
  const digits = zeroDecimal.has(code) ? 0 : 2;
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency: code,
      maximumFractionDigits: digits,
      minimumFractionDigits: digits,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString("en-IN", { maximumFractionDigits: digits })} ${code}`;
  }
}

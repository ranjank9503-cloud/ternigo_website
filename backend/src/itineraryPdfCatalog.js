function collapseSpaces(s) {
  return String(s ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

/** @returns {{ durationNights?: number, durationDays?: number, source?: string }} */
export function extractDurationFromText(text, fallbackDayCount = 0) {
  const raw = String(text ?? "");
  const norm = raw.replace(/\s+/g, " ");

  const pipeSum = [...norm.matchAll(/\b(\d+)\s*N\b(?!\w)/gi)];
  if (pipeSum.length >= 2) {
    const nights = pipeSum.reduce((sum, m) => sum + Number(m[1]), 0);
    if (nights > 0 && nights < 60) {
      const explicitDays = norm.match(/\b(\d+)\s*Night[s]?\s*\/\s*(\d+)\s*Day[s]?/i);
      const days = explicitDays ? Number(explicitDays[2]) : nights + 1;
      return { durationNights: nights, durationDays: days, source: "segment_nights" };
    }
  }

  const patterns = [
    { re: /\b(\d+)\s*Night[s]?\s*\/\s*(\d+)\s*Day[s]?/i, nights: 1, days: 2 },
    { re: /\b(\d+)\s*Day[s]?\s*\/\s*(\d+)\s*Night[s]?/i, nights: 2, days: 1 },
    { re: /\b(\d+)\s*D\s*\/\s*(\d+)\s*N\b/i, nights: 2, days: 1 },
    { re: /\b(\d+)\s*N\s*\/\s*(\d+)\s*D\b/i, nights: 1, days: 2 },
    { re: /\b(\d+)\s*days?\s*(?:·|-|\/|,)\s*(\d+)\s*nights?/i, nights: 2, days: 1 },
    { re: /\b(\d+)\s*nights?\s*(?:·|-|\/|,)\s*(\d+)\s*days?/i, nights: 1, days: 2 },
    { re: /\b(\d+)\s*night[s]?\s+(\d+)\s*day[s]?\b/i, nights: 1, days: 2 },
  ];

  for (const { re, nights, days } of patterns) {
    const m = norm.match(re);
    if (m) {
      const durationNights = Number(m[nights]) || 0;
      const durationDays = Number(m[days]) || durationNights + 1;
      if (durationDays > 0 && durationDays <= 60) {
        return { durationNights, durationDays, source: "header_pattern" };
      }
    }
  }

  const dayLabels = [...raw.matchAll(/\bDay\s*[-–]?\s*(\d+)\b/gi)].map((m) => Number(m[1]));
  const ordinalDays = [...raw.matchAll(/\b(?:Day|D)\s*(\d+)\s*[:.)]/gi)].map((m) => Number(m[1]));
  const maxDay = Math.max(0, ...dayLabels, ...ordinalDays);
  if (maxDay > 0) {
    return {
      durationDays: maxDay,
      durationNights: Math.max(0, maxDay - 1),
      source: "day_count",
    };
  }

  const loneDays = norm.match(/\b(\d+)\s*(?:days?|day\s+tour)\b/i);
  if (loneDays) {
    const durationDays = Math.max(1, Number(loneDays[1]));
    return { durationDays, durationNights: Math.max(0, durationDays - 1), source: "lone_days" };
  }

  const dc = Math.max(0, Math.round(Number(fallbackDayCount) || 0));
  if (dc > 0) {
    return { durationDays: dc, durationNights: Math.max(0, dc - 1), source: "itinerary_days" };
  }

  return {};
}

/** @returns {{ amount: number, currency: string, raw?: string, source?: string } | null} */
export function extractPriceFromText(text) {
  const norm = collapseSpaces(text);
  const patterns = [
    {
      re: /(?:starting\s+from|starts?\s+at|from|@|price\s*:?)\s*(?:₹|INR|Rs\.?\s*)([\d,]+(?:\.\d+)?)/i,
      currency: "INR",
    },
    {
      re: /(?:₹|INR|Rs\.?\s*)([\d,]+(?:\.\d+)?)\s*(?:\/\s*)?(?:per\s+)?(?:person|pax|adult|pp)\b/i,
      currency: "INR",
    },
    {
      re: /(?:INR|Rs\.?)\s*([\d,]+(?:\.\d+)?)/i,
      currency: "INR",
    },
    {
      re: /(?:USD|US\$)\s*([\d,]+(?:\.\d+)?)/i,
      currency: "USD",
    },
    {
      re: /\$\s*([\d,]+(?:\.\d+)?)\s*(?:USD|per\s+person|pp)?/i,
      currency: "USD",
    },
    {
      re: /(?:EUR|€)\s*([\d,]+(?:\.\d+)?)/i,
      currency: "EUR",
    },
  ];

  for (const { re, currency } of patterns) {
    const m = norm.match(re);
    if (m?.[1]) {
      const amount = Number(m[1].replace(/,/g, ""));
      if (Number.isFinite(amount) && amount >= 1000 && amount < 50_000_000) {
        return { amount: Math.round(amount), currency, raw: m[0], source: "regex" };
      }
    }
  }

  return null;
}

/** @returns {"single" | "couple" | "group" | undefined} */
export function extractPriceBasisFromText(text) {
  const t = collapseSpaces(text).toLowerCase();
  if (/\bbased\s+on\s+2\s+pax\b|\bper\s+couple\b|\bdouble\s+occupancy\b|\btwin\s+share\b/.test(t)) {
    return "couple";
  }
  if (/\bper\s+person\b|\bper\s+pax\b|\bper\s+adult\b|\bsingle\s+occupancy\b|\b1\s+pax\b/.test(t)) {
    return "single";
  }
  if (/\bgroup\s+of\b|\bminimum\s+\d+\s+pax\b|\bper\s+group\b/.test(t)) {
    return "group";
  }
  return undefined;
}

export function extractSuggestedTitleFromText(text, fallbackTitle = "") {
  const fallback = String(fallbackTitle ?? "").trim();
  if (fallback.length >= 4) return fallback;

  const lines = String(text ?? "")
    .split(/\n/)
    .map((l) => collapseSpaces(l))
    .filter((l) => l.length >= 8 && l.length <= 120);

  const skip = /^(itinerary|day\s+\d|page\s+\d|www\.|http|included|excluded)/i;
  for (const line of lines.slice(0, 20)) {
    if (skip.test(line)) continue;
    if (/\d+\s*night|\d+\s*day|tour|package|departure|fit\b/i.test(line)) return line;
  }
  return lines[0] ?? "";
}

export function formatPackageDuration(nights, days) {
  const n = Math.max(0, Math.round(nights));
  const d = Math.max(1, Math.round(days));
  return `${n} night${n === 1 ? "" : "s"} · ${d} day${d === 1 ? "" : "s"}`;
}

/**
 * Merge PDF heuristics + optional LLM catalog block into admin catalog fields.
 * @param {object} args
 */
export function buildCatalogSuggestions({
  pdfText,
  anchors,
  llmCatalog,
  template,
  packageTitle,
  destinationSlug,
}) {
  const dayCount = Array.isArray(template?.days) ? template.days.length : 0;
  const durationFromPdf = extractDurationFromText(pdfText, dayCount);

  let durationDays =
    anchors?.durationDays ??
    llmCatalog?.durationDays ??
    durationFromPdf.durationDays ??
    (dayCount > 0 ? dayCount : undefined);
  let durationNights =
    anchors?.durationNights ??
    llmCatalog?.durationNights ??
    durationFromPdf.durationNights ??
    (durationDays != null ? Math.max(0, durationDays - 1) : undefined);

  if (durationDays != null && durationNights == null) {
    durationNights = Math.max(0, durationDays - 1);
  }
  if (durationNights != null && durationDays == null) {
    durationDays = durationNights + 1;
  }

  const priceFromPdf = extractPriceFromText(pdfText);
  const priceFromAnchors =
    anchors?.startingPriceInr != null
      ? { amount: anchors.startingPriceInr, currency: "INR", source: "anchors" }
      : null;
  const priceFromLlm =
    llmCatalog?.packagePrice != null && Number(llmCatalog.packagePrice) > 0
      ? { amount: Math.round(Number(llmCatalog.packagePrice)), currency: "INR", source: "llm" }
      : null;

  const pickedPrice = priceFromAnchors ?? priceFromPdf ?? priceFromLlm;
  let packagePrice;
  let priceNote;
  if (pickedPrice?.currency === "INR") {
    packagePrice = pickedPrice.amount;
  } else if (pickedPrice) {
    priceNote = `Supplier price: ${pickedPrice.currency} ${pickedPrice.amount.toLocaleString("en-US")} (set INR manually in catalog).`;
  }

  const packagePriceBasis =
    llmCatalog?.packagePriceBasis ??
    anchors?.priceBasis ??
    extractPriceBasisFromText(pdfText) ??
    "couple";

  const title =
    String(llmCatalog?.title ?? "").trim() ||
    extractSuggestedTitleFromText(pdfText, packageTitle) ||
    String(packageTitle ?? "").trim();

  const highlightParts = [
    String(llmCatalog?.highlights ?? "").trim(),
    anchors?.packageTitleLine,
    anchors?.departureDates ? `Departs ${anchors.departureDates}` : "",
    anchors?.originCity ? `Ex ${anchors.originCity}` : "",
    anchors?.airline,
  ].filter(Boolean);

  const highlights = [...new Set(highlightParts.join(" · ").split(" · ").map((s) => s.trim()).filter(Boolean))].join(
    " · ",
  );

  const region =
    String(llmCatalog?.region ?? destinationSlug ?? "").trim() ||
    (destinationSlug ? destinationSlug : "");

  const duration =
    durationNights != null && durationDays != null
      ? formatPackageDuration(durationNights, durationDays)
      : undefined;

  return {
    title,
    inquiryName: title,
    ...(duration ? { duration } : {}),
    ...(durationNights != null ? { durationNights } : {}),
    ...(durationDays != null ? { durationDays } : {}),
    ...(packagePrice != null ? { packagePrice, packagePriceSource: "manual" } : {}),
    packagePriceBasis,
    ...(highlights ? { highlights } : {}),
    ...(region ? { region } : {}),
    ...(priceNote ? { priceNote } : {}),
    meta: {
      durationSource: durationFromPdf.source ?? anchors?.durationSource,
      priceSource: pickedPrice?.source,
      priceCurrency: pickedPrice?.currency,
    },
  };
}
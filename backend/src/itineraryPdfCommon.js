/** Customer-facing quote (CRM field is stored as estimatedTotal). */
export function customerQuotedTotal(booking) {
  const raw =
    booking?.quotedTotal ??
    booking?.itineraryMeta?.quotedTotal ??
    booking?.estimatedTotal ??
    booking?.itineraryMeta?.estimatedTotal;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/** Standard fonts in PDFKit miss many Unicode symbols (e.g. →). */
export function pdfSafeText(value) {
  return String(value ?? "")
    .replace(/\u2192/g, " to ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u00a0/g, " ");
}

/** Strip internal ops copy before customer PDF / share. */
export function customerFacingText(value) {
  return pdfSafeText(value)
    .replace(/\s+per PDF\b/gi, "")
    .replace(/\bper PDF:\s*/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function plainTextFromHtml(value) {
  return customerFacingText(
    String(value ?? "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n")
      .replace(/<li[^>]*>/gi, " • ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

export function listItemsFromTripText(text) {
  const lines = String(text ?? "")
    .split(/\n+/)
    .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);
  const items = [];
  for (const line of lines) {
    if (line.includes(" · ")) {
      items.push(
        ...line.split(/\s*·\s*/).map((s) => customerFacingText(s).trim()).filter(Boolean),
      );
    } else {
      items.push(customerFacingText(line));
    }
  }
  return items;
}

export function dayTitleLine(day) {
  const n = day.dayNumber;
  const rawTitle = String(day.title ?? "").trim() || "Itinerary";
  if (/^day\s*0*\d+/i.test(rawTitle)) return rawTitle;
  return `Day ${n} — ${rawTitle}`;
}

export function calendarSubtitle(day) {
  if (!day?.date) return "";
  const date = new Date(`${day.date}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

const NON_HOTEL_ITEM_TYPES = new Set([
  "activity",
  "transport",
  "restaurant",
  "place",
]);

export function isItineraryHotelActivity(activity) {
  if (activity?.leisure || !String(activity?.title ?? "").trim()) return false;
  const type = String(activity.itemType ?? "").trim().toLowerCase();
  if (type === "hotel") return true;
  if (NON_HOTEL_ITEM_TYPES.has(type)) return false;
  if (activity.roomTypeName?.trim() || activity.mealPlan?.trim()) return true;
  if (activity.stayPrice != null && activity.stayPrice > 0) return true;
  if (activity.propertySlug?.trim()) return true;
  const t = String(activity.title).toLowerCase();
  if (/\b(transfer|airport|pickup|drop-off|drop off)\b/.test(t)) return false;
  return (
    /\b(hotel|resort|radisson|marriott|hilton|hyatt|sheraton|ibis|villa)\b/.test(t) ||
    /\b(check-in|check in)\b/.test(t)
  );
}

export function siteBaseUrl() {
  const raw =
    process.env.PUBLIC_APP_URL ||
    process.env.CORS_ORIGIN ||
    "https://www.ternigo.in";
  return raw.split(",")[0].trim().replace(/\/$/, "");
}
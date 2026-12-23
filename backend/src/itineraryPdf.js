import { getBookingById, getBookingByShareToken } from "./bookings.js";
import {
  calendarSubtitle,
  customerFacingText,
  customerQuotedTotal,
  dayTitleLine,
  listItemsFromTripText,
  plainTextFromHtml,
  siteBaseUrl,
} from "./itineraryPdfCommon.js";
import { fetchImageAsDataUri } from "./itineraryPdfImages.js";
import { resolveMediaUrl } from "./mediaUrls.js";

const SUPPORT_EMAIL = "support@teringo.in";

const TIME_SLOT_LABELS = {
  morning: "Morning",
  noon: "Noon",
  evening: "Evening",
  full_day: "Full day",
  morning_to_noon: "Morning to noon",
  noon_to_evening: "Noon to evening",
  morning_to_evening: "Morning to evening",
};

const MEAL_TYPE_LABELS = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
  other: "Other",
};

const TRANSPORT_LABELS = {
  ferry: "Ferry",
  flight: "Flight",
  car: "Car",
  train: "Train",
  boat: "Boat",
};

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatInr(amount) {
  if (amount === undefined || amount === null || !Number.isFinite(Number(amount))) {
    return "";
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

function formatTripDateRange(startDate, totalDays) {
  if (!startDate || totalDays < 1) return null;
  const start = new Date(`${startDate}T12:00:00`);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(start);
  end.setDate(end.getDate() + (totalDays - 1));
  const sameYear = start.getFullYear() === end.getFullYear();
  const startStr = start.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  });
  const endStr = end.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `${startStr} – ${endStr}`;
}

function formatItineraryDate(iso, dayNumber) {
  if (!iso) return { headline: `Day ${dayNumber}`, subline: "" };
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return { headline: `Day ${dayNumber}`, subline: "" };
  return {
    headline: date.toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }),
    subline: date.toLocaleDateString("en-IN", {
      weekday: "short",
      month: "short",
      day: "numeric",
    }),
  };
}

function activityTimeLabel(activity) {
  if (activity?.time?.trim()) return activity.time.trim();
  if (activity?.timeSlot) return TIME_SLOT_LABELS[activity.timeSlot] ?? "";
  return "";
}

function computeItineraryTotal(packagePrice, days) {
  let addOns = 0;
  let upgrades = 0;
  const base = Number.isFinite(Number(packagePrice)) ? Math.max(0, Number(packagePrice)) : 0;
  const addOnLines = [];
  const upgradeLines = [];

  for (const day of days ?? []) {
    for (const activity of day.activities ?? []) {
      if (
        activity.inclusion === "optional" &&
        activity.selected === true &&
        typeof activity.price === "number" &&
        activity.price > 0
      ) {
        addOns += activity.price;
        addOnLines.push({ title: activity.title || "Add-on", amount: activity.price });
      }
      if (
        activity.upgradeSelected === true &&
        typeof activity.upgradePrice === "number" &&
        activity.upgradePrice > 0
      ) {
        upgrades += activity.upgradePrice;
        upgradeLines.push({
          title: activity.title || "Upgrade",
          amount: activity.upgradePrice,
        });
      }
    }
  }

  return {
    base,
    addOns,
    upgrades,
    total: base + addOns + upgrades,
    addOnLines,
    upgradeLines,
  };
}

function textBlockToListHtml(text) {
  const lines = listItemsFromTripText(text);
  if (!lines.length) return "";
  return `<ul class="trip-list">${lines.map((line) => `<li>${escapeHtml(customerFacingText(line))}</li>`).join("")}</ul>`;
}

function textBlockToParagraphHtml(text) {
  const raw = String(text ?? "").trim();
  if (!raw) return "";
  return `<p class="notes">${escapeHtml(raw)}</p>`;
}

async function dayHeroImage(day) {
  const candidates = [
    ...(Array.isArray(day.gallery) ? day.gallery : []),
    day.image,
  ].filter(Boolean);
  for (const raw of candidates) {
    const url = await resolveMediaUrl(raw);
    if (url.startsWith("http://") || url.startsWith("https://")) {
      const embedded = await fetchImageAsDataUri(url);
      return embedded || url;
    }
  }
  return "";
}

async function buildItineraryHtml(booking) {
  const days = Array.isArray(booking.days) ? booking.days : [];
  const segments = booking.segments ?? booking.itineraryMeta?.segments ?? [];
  const route = booking.route ?? booking.itineraryMeta?.route ?? [];
  const tripIncludes =
    booking.tripIncludes ?? booking.itineraryMeta?.tripIncludes ?? "";
  const tripExcludes =
    booking.tripExcludes ?? booking.itineraryMeta?.tripExcludes ?? "";
  const tripNotes = booking.tripNotes ?? booking.itineraryMeta?.tripNotes ?? "";
  const displayTotal = customerQuotedTotal(booking);
  const tripRange = booking.startDate
    ? formatTripDateRange(booking.startDate, days.length)
    : null;
  const logoUrl = `${siteBaseUrl()}/brand/ternigo-logo-full-transparent.png`;
  const generatedAt = new Date().toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const routeHtml =
    route.length > 0
      ? `<section class="section">
          <h2>Route</h2>
          <p class="route">${route
            .map((stop, index) => {
              const label = escapeHtml(stop.label);
              const transport = stop.transportToNext
                ? TRANSPORT_LABELS[stop.transportToNext] ?? stop.transportToNext
                : stop.transportLabel;
              const arrow =
                index < route.length - 1 && transport
                  ? ` <span class="muted">→ ${escapeHtml(transport)}</span>`
                  : index < route.length - 1
                    ? " →"
                    : "";
              return `<strong>${label}</strong>${arrow}`;
            })
            .join(" ")}</p>
        </section>`
      : "";

  const segmentsHtml =
    segments.length > 0
      ? `<section class="section">
          <h2>Stay overview</h2>
          <ul>${segments
            .map(
              (seg) =>
                `<li>${escapeHtml(seg.locationName)} · ${escapeHtml(String(seg.nights ?? 1))} night(s)</li>`,
            )
            .join("")}</ul>
        </section>`
      : "";

  const daySections = [];
  for (const day of days) {
    const titleLine = dayTitleLine(day);
    const calendar = calendarSubtitle(day);
    const hero = await dayHeroImage(day);
    const activities = (day.activities ?? []).filter(
      (a) => a.title?.trim() || a.description?.trim(),
    );
    const activityHtml = activities
      .map((activity) => {
        const time = activityTimeLabel(activity);
        const meal = activity.mealType
          ? MEAL_TYPE_LABELS[activity.mealType] ?? activity.mealType
          : "";
        const meta = [time, meal].filter(Boolean).join(" · ");
        const inclusion =
          activity.inclusion === "optional"
            ? activity.selected
              ? "Optional add-on (selected)"
              : "Optional add-on"
            : "Included";
        return `<div class="activity">
          <div class="activity-head">
            <strong>${escapeHtml(activity.title || "Activity")}</strong>
            ${meta ? `<span class="muted">${escapeHtml(meta)}</span>` : ""}
          </div>
          <p class="tags"><span>${escapeHtml(inclusion)}</span></p>
          ${activity.description ? `<p class="desc">${escapeHtml(plainTextFromHtml(activity.description))}</p>` : ""}
        </div>`;
      })
      .join("");

    const custom =
      Array.isArray(day.customRequests) && day.customRequests.length
        ? `<p class="custom"><strong>Your notes:</strong> ${escapeHtml(day.customRequests.join(" · "))}</p>`
        : "";

    daySections.push(`<section class="day">
      ${hero ? `<img class="day-hero" src="${escapeHtml(hero)}" alt="" />` : ""}
      <div class="day-head">
        <span class="day-num">${escapeHtml(String(day.dayNumber))}</span>
        <div>
          <h3>${escapeHtml(titleLine)}</h3>
          ${calendar ? `<p class="muted">${escapeHtml(calendar)}</p>` : ""}
        </div>
      </div>
      ${day.summary ? `<p class="summary">${escapeHtml(day.summary)}</p>` : ""}
      ${activityHtml}
      ${custom}
    </section>`);
  }

  const pricingSection =
    displayTotal > 0
      ? `<section class="section pricing-box">
          <h2>Quoted price</h2>
          <p class="quoted-amount">${formatInr(displayTotal)}</p>
          <p class="pricing-note">Final amount confirmed by Ternigo after availability check. All prices in INR.</p>
        </section>`
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(booking.destinationName)} itinerary · Ternigo</title>
  <style>
    * { box-sizing: border-box; }
    @page { margin: 14mm 12mm; }
    body {
      font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
      color: #0f2942;
      font-size: 10.5pt;
      line-height: 1.55;
      margin: 0;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #c9a227;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .logo { height: 36px; }
    .meta { text-align: right; font-size: 10px; color: #64748b; }
    h1 { font-size: 22px; margin: 0 0 4px; color: #0f2942; }
    .sub { color: #475569; margin: 0 0 12px; }
    .pill-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
    .pill {
      background: #f1f5f9;
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 10px;
      font-weight: 600;
    }
    .section { margin-bottom: 20px; page-break-inside: avoid; }
    .pricing-box {
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 16px 18px;
      background: #f8fafc;
    }
    .quoted-amount {
      margin: 6px 0 0;
      font-size: 22pt;
      font-weight: 700;
      color: #1a4332;
    }
    .pricing-note {
      margin: 8px 0 0;
      font-size: 9pt;
      color: #64748b;
    }
    h2 {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #c9a227;
      margin: 0 0 8px;
    }
    .route { margin: 0; line-height: 1.6; }
    ul { margin: 0; padding-left: 18px; }
    ul.trip-list { padding-left: 16px; line-height: 1.65; }
    ul.trip-list li { margin-bottom: 10px; }
    .day {
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 16px;
      page-break-inside: avoid;
    }
    .day-hero {
      width: 100%;
      max-height: 140px;
      object-fit: cover;
      border-radius: 8px;
      margin-bottom: 10px;
    }
    .day-head { display: flex; gap: 10px; align-items: flex-start; margin-bottom: 8px; }
    .day-num {
      background: #0f2942;
      color: #fff;
      font-weight: 700;
      border-radius: 8px;
      min-width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    h3 { margin: 0; font-size: 14px; }
    .muted { color: #64748b; }
    .summary { margin: 0 0 8px; }
    .activity {
      border-top: 1px solid #e2e8f0;
      padding: 14px 0 16px;
      margin-top: 4px;
    }
    .activity-head { display: flex; justify-content: space-between; gap: 8px; }
    .tags span {
      display: inline-block;
      background: #f8fafc;
      border-radius: 6px;
      padding: 2px 6px;
      margin-right: 4px;
      font-size: 9px;
      color: #475569;
    }
    .desc {
      margin: 8px 0 0;
      color: #334155;
      line-height: 1.65;
      max-width: 52em;
    }
    .custom { margin: 8px 0 0; font-size: 10px; color: #0369a1; }
    .disclaimer {
      margin-top: 16px;
      font-size: 9px;
      color: #64748b;
      border-top: 1px solid #e2e8f0;
      padding-top: 10px;
    }
    .footer { margin-top: 8px; font-size: 9px; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="header">
    <img class="logo" src="${escapeHtml(logoUrl)}" alt="Ternigo" />
    <div class="meta">
      <div>Reference ${escapeHtml(booking.id)}</div>
      <div>Generated ${escapeHtml(generatedAt)}</div>
    </div>
  </div>

  <h1>${escapeHtml(booking.destinationName)}</h1>
  <p class="sub">${escapeHtml(booking.duration)} · ${escapeHtml(booking.travelStyle)}${
    booking.travelers ? ` · ${escapeHtml(String(booking.travelers))} traveller(s)` : ""
  }</p>
  <div class="pill-row">
    ${tripRange ? `<span class="pill">${escapeHtml(tripRange)}</span>` : ""}
    <span class="pill">${days.length} day${days.length === 1 ? "" : "s"}</span>
    <span class="pill">Status: ${escapeHtml(booking.status ?? "pending")}</span>
  </div>

  ${pricingSection}

  ${routeHtml}
  ${segmentsHtml}

  ${tripIncludes ? `<section class="section"><h2>What's included</h2>${textBlockToListHtml(tripIncludes)}</section>` : ""}
  ${tripExcludes ? `<section class="section"><h2>Not included</h2>${textBlockToListHtml(tripExcludes)}</section>` : ""}
  ${tripNotes ? `<section class="section"><h2>Additional notes</h2>${textBlockToParagraphHtml(tripNotes)}</section>` : ""}

  <section class="section">
    <h2>Day by day</h2>
    ${daySections.join("") || "<p>No itinerary days on file.</p>"}
  </section>

  <p class="disclaimer">
    This document is an itinerary summary for planning purposes. Availability, flights, and final pricing are confirmed by the Ternigo team after your request.
    Contact ${escapeHtml(SUPPORT_EMAIL)} and quote reference ${escapeHtml(booking.id)} for changes or questions.
  </p>
  <p class="footer">Ternigo Trips · ternigo.in</p>
</body>
</html>`;
}

async function launchBrowser() {
  const { launchBrowser: launch } = await import("./itineraryPdfBrowser.js");
  return launch();
}

export function itineraryPdfFilename(booking) {
  const slug = String(booking.destinationSlug || "trip")
    .replace(/[^a-z0-9-]+/gi, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const days = Array.isArray(booking.days) ? booking.days.length : 0;
  const ref = String(booking.id || "ref").slice(0, 8);
  return `Ternigo-${slug || "trip"}-${days}D-${ref}.pdf`;
}

export async function generateItineraryPdf(booking) {
  if (!booking) {
    throw new Error("Booking is required.");
  }

  const engine = String(process.env.PDF_ENGINE ?? "web").toLowerCase();
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_VERSION);

  if (engine === "pdfkit") {
    const { generateItineraryPdfBuffer } = await import("./itineraryPdfKit.js");
    return generateItineraryPdfBuffer(booking);
  }

  const tryWebCapture =
    engine !== "html" &&
    booking.shareToken &&
    (!isServerless || process.env.PDF_RENDER_WEB === "1");

  if (tryWebCapture) {
    try {
      const { generateItineraryPdfFromWeb } = await import("./itineraryPdfRender.js");
      return await generateItineraryPdfFromWeb(booking);
    } catch (err) {
      console.error("itinerary pdf web render failed", err?.message ?? err, err?.stack);
    }
  }

  if (!isServerless) {
    try {
      return await generateItineraryPdfPuppeteerHtml(booking);
    } catch (err) {
      console.error("itinerary pdf html puppeteer failed", err?.message ?? err, err?.stack);
    }
  }

  const { generateItineraryPdfBuffer } = await import("./itineraryPdfKit.js");
  return generateItineraryPdfBuffer(booking);
}

async function generateItineraryPdfPuppeteerHtml(booking) {
  const html = await buildItineraryHtml(booking);
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await page.emulateMediaType("print");
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "14mm", bottom: "14mm", left: "12mm", right: "12mm" },
      timeout: 45_000,
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}

export async function sendItineraryPdfResponse(res, booking) {
  const pdf = await generateItineraryPdf(booking);
  const filename = itineraryPdfFilename(booking);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Content-Length", String(pdf.length));
  res.send(pdf);
}

export async function loadBookingForSharedPdf(shareToken) {
  return getBookingByShareToken(shareToken);
}

export async function loadBookingForIdPdf(id) {
  return getBookingById(id);
}

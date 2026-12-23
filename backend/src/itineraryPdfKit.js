import PDFDocument from "pdfkit";
import {
  calendarSubtitle,
  customerFacingText,
  customerQuotedTotal,
  dayTitleLine,
  listItemsFromTripText,
  isItineraryHotelActivity,
  plainTextFromHtml,
  siteBaseUrl,
} from "./itineraryPdfCommon.js";
import { fetchImageBuffer } from "./itineraryPdfImages.js";
import {
  buildPropertyRefsForBooking,
  resolveActivityGallery,
  resolveActivityHeroImage,
} from "./itineraryPdfMedia.js";

const SUPPORT_EMAIL = "support@teringo.in";
const OCEAN = "#0f2942";
const GOLD = "#b8860b";
const MUTED = "#64748b";
const BORDER = "#e2e8f0";
const PANEL = "#f8fafc";
const FOREST = "#1a4332";

const TIME_SLOT_LABELS = {
  morning: "Morning",
  noon: "Noon",
  evening: "Evening",
  full_day: "Full day",
  morning_to_noon: "Morning to noon",
  noon_to_evening: "Noon to evening",
  morning_to_evening: "Morning to evening",
};

const BODY_LINE_GAP = 5;
const LIST_LINE_GAP = 6;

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
  return `${startStr} - ${endStr}`;
}

function activityTimeLabel(activity) {
  if (activity?.time?.trim()) return activity.time.trim();
  if (activity?.timeSlot) return TIME_SLOT_LABELS[activity.timeSlot] ?? "";
  return "";
}

function tripListItems(text) {
  return listItemsFromTripText(text);
}

function contentWidth(doc) {
  return doc.page.width - doc.page.margins.left - doc.page.margins.right;
}

function ensureSpace(doc, minHeight = 80) {
  if (doc.y + minHeight > doc.page.height - doc.page.margins.bottom) {
    doc.addPage();
  }
}

function drawHairline(doc, gapAfter = 14) {
  const x0 = doc.page.margins.left;
  const x1 = doc.page.width - doc.page.margins.right;
  const y = doc.y + 4;
  doc
    .strokeColor(BORDER)
    .lineWidth(0.75)
    .moveTo(x0, y)
    .lineTo(x1, y)
    .stroke();
  doc.y = y + gapAfter;
}

function sectionHeading(doc, title) {
  doc.moveDown(1);
  doc.fillColor(GOLD).fontSize(10).font("Helvetica-Bold").text(title.toUpperCase(), {
    characterSpacing: 0.6,
  });
  doc.moveDown(0.55);
  doc.fillColor(OCEAN).font("Helvetica");
}

function bodyText(doc, text, opts = {}) {
  const safe = customerFacingText(text);
  if (!safe) return;
  doc.fontSize(10).fillColor(OCEAN).text(safe, {
    width: contentWidth(doc),
    lineGap: BODY_LINE_GAP,
    paragraphGap: 8,
    ...opts,
  });
}

function embedFitImage(doc, buffer, maxHeight = 118) {
  if (!buffer) return;
  doc.moveDown(0.35);
  ensureSpace(doc, maxHeight + 24);
  const x = doc.page.margins.left;
  const y = doc.y;
  try {
    doc.image(buffer, x, y, {
      fit: [contentWidth(doc), maxHeight],
    });
    doc.y = y + maxHeight + 16;
  } catch {
    /* skip corrupt/unsupported image bytes */
  }
  doc.moveDown(0.2);
}

function embedGalleryRow(doc, buffers) {
  const valid = buffers.filter(Boolean).slice(0, 3);
  if (!valid.length) return;
  doc.moveDown(0.3);
  const gap = 8;
  const thumbH = 62;
  const thumbW = (contentWidth(doc) - gap * (valid.length - 1)) / valid.length;
  ensureSpace(doc, thumbH + 20);
  let x = doc.page.margins.left;
  const y = doc.y;
  for (const buf of valid) {
    try {
      doc.image(buf, x, y, { fit: [thumbW, thumbH] });
    } catch {
      /* skip */
    }
    x += thumbW + gap;
  }
  doc.y = y + thumbH + 14;
}

function drawQuotePanel(doc, amountInr) {
  const x = doc.page.margins.left;
  const w = contentWidth(doc);
  const pad = 14;
  const top = doc.y;
  doc.font("Helvetica-Bold").fontSize(22).fillColor(FOREST);
  const amountH = doc.heightOfString(amountInr, { width: w - pad * 2 });
  doc.fontSize(9).font("Helvetica");
  const note =
    "Final amount confirmed by Ternigo after availability check. All prices in INR.";
  const noteH = doc.heightOfString(note, { width: w - pad * 2, lineGap: 3 });
  const boxH = pad * 2 + 14 + amountH + 8 + noteH;

  ensureSpace(doc, boxH + 10);
  doc
    .roundedRect(x, top, w, boxH, 8)
    .fillAndStroke(PANEL, BORDER);
  doc.y = top + pad;
  doc.x = x + pad;
  doc.fillColor(GOLD).fontSize(9).font("Helvetica-Bold").text("QUOTED PRICE");
  doc.moveDown(0.35);
  doc.font("Helvetica-Bold").fontSize(22).fillColor(FOREST).text(amountInr, {
    width: w - pad * 2,
  });
  doc.moveDown(0.35);
  doc
    .fontSize(9)
    .font("Helvetica")
    .fillColor(MUTED)
    .text(note, { width: w - pad * 2, lineGap: 3 });
  doc.fillColor(OCEAN);
  doc.y = top + boxH + 16;
  doc.x = doc.page.margins.left;
}

function renderActivityBlock(doc, activity, propertyRefs, loadImage) {
  const time = activityTimeLabel(activity);
  const inclusion =
    activity.inclusion === "optional"
      ? activity.selected
        ? "Optional (selected)"
        : "Optional"
      : "Included";
  const isStay = isItineraryHotelActivity(activity);
  const meta = [time, inclusion].filter(Boolean).join(" · ");

  ensureSpace(doc, isStay ? 200 : 160);
  doc.moveDown(0.55);

  if (isStay) {
    doc
      .fontSize(8)
      .font("Helvetica-Bold")
      .fillColor(FOREST)
      .text("YOUR STAY", { characterSpacing: 0.4 });
    doc.moveDown(0.35);
  }

  doc
    .fontSize(11)
    .font("Helvetica-Bold")
    .fillColor(OCEAN)
    .text(customerFacingText(activity.title || "Activity"), {
      width: contentWidth(doc),
      lineGap: 2,
    });
  doc.moveDown(0.25);
  if (meta) {
    doc.fontSize(9).font("Helvetica").fillColor(MUTED).text(customerFacingText(meta));
    doc.moveDown(0.3);
  }

  const desc = plainTextFromHtml(activity.description);
  if (desc) {
    bodyText(doc, desc);
    doc.moveDown(0.35);
  }

  const heroRaw = resolveActivityHeroImage(activity, propertyRefs);
  const galleryRaws = resolveActivityGallery(activity, propertyRefs);

  return (async () => {
    const heroBuf = heroRaw ? await loadImage(heroRaw) : null;
    if (heroBuf) {
      embedFitImage(doc, heroBuf, isStay ? 88 : 100);
    }
    const extraUrls = galleryRaws.filter((url) => url && url !== heroRaw).slice(0, 3);
    if (extraUrls.length) {
      const thumbs = await Promise.all(extraUrls.map((url) => loadImage(url)));
      embedGalleryRow(doc, thumbs);
    }
    doc.moveDown(0.15);
    drawHairline(doc, 18);
  })();
}

/**
 * Pure-JS PDF for Vercel/serverless (no Chromium). Embeds hero + gallery photos.
 */
export async function generateItineraryPdfBuffer(booking) {
  const propertyRefs = await buildPropertyRefsForBooking(booking);
  const imageCache = new Map();
  let imageFetchBudget = 48;

  async function loadImage(raw) {
    if (imageFetchBudget <= 0 || !raw) return null;
    imageFetchBudget -= 1;
    return fetchImageBuffer(raw, imageCache);
  }

  return new Promise((resolve, reject) => {
    const days = Array.isArray(booking.days) ? booking.days : [];
    const route = booking.route ?? booking.itineraryMeta?.route ?? [];
    const tripIncludes =
      booking.tripIncludes ?? booking.itineraryMeta?.tripIncludes ?? "";
    const tripExcludes =
      booking.tripExcludes ?? booking.itineraryMeta?.tripExcludes ?? "";
    const displayTotal = customerQuotedTotal(booking);
    const tripRange = booking.startDate
      ? formatTripDateRange(booking.startDate, days.length)
      : null;

    const doc = new PDFDocument({ size: "A4", margin: 56, bufferPages: true });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    (async () => {
      try {
        const logoUrl = `${siteBaseUrl()}/brand/ternigo-logo-full-transparent.png`;
        const logoBuf = await loadImage(logoUrl);
        let headerTop = doc.page.margins.top;
        if (logoBuf) {
          const logoH = 34;
          doc.image(logoBuf, doc.page.margins.left, headerTop, { height: logoH });
          headerTop += logoH + 10;
        }
        doc
          .fillColor(MUTED)
          .fontSize(8)
          .font("Helvetica")
          .text(`Ref ${booking.id}`, doc.page.margins.left, headerTop, {
            width: contentWidth(doc),
            align: "right",
          });
        doc.text(
          `Generated ${new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`,
          { align: "right" },
        );
        doc.y = headerTop + 32;

        doc.moveDown(0.6);
        doc
          .fontSize(20)
          .font("Helvetica-Bold")
          .fillColor(OCEAN)
          .text(customerFacingText(booking.destinationName ?? "Itinerary"), { align: "left" });
        doc.moveDown(0.35);
        doc.fontSize(10).font("Helvetica").fillColor(MUTED).text(
          customerFacingText(
            [
              booking.duration,
              booking.travelStyle,
              booking.travelers
                ? `${booking.travelers} traveller${booking.travelers === 1 ? "" : "s"}`
                : "",
              tripRange,
            ]
              .filter(Boolean)
              .join(" · "),
          ),
          { lineGap: 4 },
        );

        if (displayTotal > 0) {
          doc.moveDown(0.75);
          drawQuotePanel(doc, formatInr(displayTotal));
        }

        if (route.length) {
          sectionHeading(doc, "Route");
          const routeText = route
            .map((stop) => customerFacingText(stop.label))
            .filter(Boolean)
            .join(" to ");
          bodyText(doc, routeText);
          doc.moveDown(0.4);
        }

        const includes = tripListItems(tripIncludes);
        if (includes.length) {
          sectionHeading(doc, "What's included");
          for (const line of includes) {
            bodyText(doc, `• ${line}`, { lineGap: LIST_LINE_GAP, paragraphGap: 10 });
          }
          doc.moveDown(0.35);
        }

        const excludes = tripListItems(tripExcludes);
        if (excludes.length) {
          sectionHeading(doc, "Not included");
          for (const line of excludes) {
            bodyText(doc, `• ${line}`, { lineGap: LIST_LINE_GAP, paragraphGap: 10 });
          }
          doc.moveDown(0.35);
        }

        sectionHeading(doc, "Day by day");

        for (let dayIndex = 0; dayIndex < days.length; dayIndex += 1) {
          const day = days[dayIndex];
          ensureSpace(doc, 140);

          if (dayIndex > 0) {
            doc.moveDown(0.5);
            drawHairline(doc, 22);
          } else {
            doc.moveDown(0.35);
          }

          const titleLine = dayTitleLine(day);
          const calendar = calendarSubtitle(day);
          doc
            .fontSize(14)
            .font("Helvetica-Bold")
            .fillColor(OCEAN)
            .text(customerFacingText(titleLine), { lineGap: 3 });
          if (calendar) {
            doc.moveDown(0.2);
            doc.fontSize(9).font("Helvetica").fillColor(MUTED).text(calendar);
          }
          doc.moveDown(0.35);

          if (day.summary?.trim()) {
            bodyText(doc, day.summary.trim(), { lineGap: BODY_LINE_GAP });
            doc.moveDown(0.4);
          }

          const dayHeroRaw =
            day.image ||
            (Array.isArray(day.gallery) ? day.gallery.find(Boolean) : undefined);
          if (dayHeroRaw) {
            const dayHero = await loadImage(dayHeroRaw);
            embedFitImage(doc, dayHero, 108);
          }

          const activities = (day.activities ?? []).filter(
            (a) => a.title?.trim() || a.description?.trim(),
          );
          for (const activity of activities) {
            await renderActivityBlock(doc, activity, propertyRefs, loadImage);
          }

          if (Array.isArray(day.customRequests) && day.customRequests.length) {
            doc.moveDown(0.35);
            doc.fillColor("#0369a1");
            bodyText(doc, `Notes: ${day.customRequests.join(" · ")}`);
            doc.fillColor(OCEAN);
          }
        }

        doc.moveDown(1.2);
        drawHairline(doc, 12);
        doc
          .fontSize(8)
          .font("Helvetica")
          .fillColor(MUTED)
          .text(
            `This itinerary summary is for planning. Final availability and pricing are confirmed by Ternigo. Contact ${SUPPORT_EMAIL} and quote reference ${booking.id}.`,
            { lineGap: 4, width: contentWidth(doc) },
          );

        doc.end();
      } catch (err) {
        reject(err);
      }
    })();
  });
}
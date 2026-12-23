import { siteBaseUrl } from "./itineraryPdfCommon.js";

export { siteBaseUrl };
import { launchBrowser } from "./itineraryPdfBrowser.js";

export function sharedItineraryPrintUrl(shareToken) {
  const token = String(shareToken ?? "").trim();
  if (!token) return "";
  return `${siteBaseUrl()}/booking/shared/${encodeURIComponent(token)}?print=1`;
}

async function waitForLoadedImages(page, minOk = 3, timeoutMs = 12_000) {
  try {
    await page.waitForFunction(
      (min) => {
        const images = Array.from(document.images);
        if (!images.length) return false;
        const ok = images.filter((img) => img.naturalHeight > 0).length;
        return ok >= Math.min(min, images.length);
      },
      { timeout: timeoutMs },
      minOk,
    );
  } catch {
    /* continue with partial images */
  }
}

async function flushImagesInPage(page) {
  await page.evaluate(async () => {
    const delay = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelectorAll("img").forEach((img) => {
      img.loading = "eager";
    });
    const step = Math.max(400, window.innerHeight * 0.8);
    const maxY = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
    for (let y = 0; y <= maxY; y += step) {
      window.scrollTo(0, y);
      await delay(80);
    }
    window.scrollTo(0, 0);
    await delay(200);
  });
}

async function printPageToPdf(page) {
  await page.emulateMediaType("screen");
  const pdf = await page.pdf({
    format: "A4",
    printBackground: true,
    preferCSSPageSize: false,
    margin: { top: "12mm", bottom: "14mm", left: "10mm", right: "10mm" },
    timeout: 25_000,
  });
  return Buffer.from(pdf);
}

/**
 * Load the SSR HTML of ?print=1 (same markup as the site) and print to PDF.
 * Avoids networkidle2 and client-only ready markers (fits Vercel 60s limit).
 */
export async function generateItineraryPdfFromPrintHtml(booking) {
  const shareToken = String(booking?.shareToken ?? "").trim();
  const url = sharedItineraryPrintUrl(shareToken);
  if (!url) {
    throw new Error("Booking has no share link; finalize the itinerary share first.");
  }

  console.info("itinerary pdf fetch print html", url);
  const htmlRes = await fetch(url, {
    headers: {
      "User-Agent": "TernigoItineraryPdf/1.0",
      Accept: "text/html",
    },
    signal: AbortSignal.timeout(15_000),
  });
  if (!htmlRes.ok) {
    throw new Error(`Print page returned HTTP ${htmlRes.status}`);
  }
  const html = await htmlRes.text();

  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
    await page.setContent(html, {
      waitUntil: "load",
      timeout: 30_000,
      url,
    });
    await flushImagesInPage(page);
    await waitForLoadedImages(page, 2, 12_000);
    return await printPageToPdf(page);
  } finally {
    await browser.close();
  }
}

/** Navigate to the live print URL (fallback if fetch HTML is incomplete). */
export async function generateItineraryPdfFromWebNavigation(booking) {
  const shareToken = String(booking?.shareToken ?? "").trim();
  const url = sharedItineraryPrintUrl(shareToken);
  if (!url) {
    throw new Error("Booking has no share link; finalize the itinerary share first.");
  }

  console.info("itinerary pdf web navigation", url);
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 });
    await page.goto(url, { waitUntil: "load", timeout: 30_000 });
    await page.waitForSelector("[data-itinerary-root]", { timeout: 12_000 }).catch(() => {});
    await flushImagesInPage(page);
    await waitForLoadedImages(page, 2, 10_000);
    return await printPageToPdf(page);
  } finally {
    await browser.close();
  }
}

/** Primary web capture: fetch SSR HTML, then goto fallback. */
export async function generateItineraryPdfFromWeb(booking) {
  let printErr;
  try {
    return await generateItineraryPdfFromPrintHtml(booking);
  } catch (err) {
    printErr = err;
    console.warn("itinerary pdf print-html path failed", err?.message ?? err);
    const msg = String(err?.message ?? err);
    if (/spawn|executable|chromium|ENOENT/i.test(msg)) {
      throw err;
    }
  }
  try {
    return await generateItineraryPdfFromWebNavigation(booking);
  } catch (navErr) {
    if (printErr) {
      navErr.cause = printErr;
    }
    throw navErr;
  }
}


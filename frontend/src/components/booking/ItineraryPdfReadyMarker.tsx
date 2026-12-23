"use client";

import { useEffect } from "react";

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function scrollAndEagerLoadImages() {
  document.querySelectorAll("img").forEach((img) => {
    img.loading = "eager";
  });

  const step = Math.max(500, window.innerHeight * 0.85);
  const maxY = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
  for (let y = 0; y <= maxY; y += step) {
    window.scrollTo(0, y);
    await delay(120);
  }
  window.scrollTo(0, 0);
  await delay(200);
}

async function waitForImagesLoaded() {
  for (let pass = 0; pass < 4; pass += 1) {
    const images = Array.from(document.images);
    await Promise.all(
      images.map(
        (img) =>
          new Promise<void>((resolve) => {
            if (img.complete && img.naturalHeight > 0) {
              resolve();
              return;
            }
            const done = () => resolve();
            img.addEventListener("load", done, { once: true });
            img.addEventListener("error", done, { once: true });
            if (img.loading === "lazy") img.loading = "eager";
          }),
      ),
    );
    await delay(350);
  }
}

/** Signals headless PDF capture that images/fonts have settled. */
export default function ItineraryPdfReadyMarker() {
  useEffect(() => {
    let cancelled = false;

    async function prepare() {
      await delay(300);
      await scrollAndEagerLoadImages();
      await waitForImagesLoaded();
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      if (!cancelled) {
        document.documentElement.setAttribute("data-itinerary-pdf-ready", "true");
      }
    }

    void prepare();
    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}

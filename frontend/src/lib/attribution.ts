export type AttributionPayload = {
  channel?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  landingPath?: string;
  referrer?: string;
  capturedAt?: string;
};

const STORAGE_KEY = "ternigo_attribution_v1";

function readStored(): AttributionPayload {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as AttributionPayload;
  } catch {
    return {};
  }
}

function writeStored(data: AttributionPayload) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

/** First-touch: capture UTM + landing page once per browser session. */
export function captureAttributionFromUrl() {
  if (typeof window === "undefined") return;

  const existing = readStored();
  const params = new URLSearchParams(window.location.search);
  const next: AttributionPayload = { ...existing };

  const utmSource = params.get("utm_source")?.trim();
  const utmMedium = params.get("utm_medium")?.trim();
  const utmCampaign = params.get("utm_campaign")?.trim();
  const utmContent = params.get("utm_content")?.trim();
  const utmTerm = params.get("utm_term")?.trim();

  if (!next.utmSource && utmSource) next.utmSource = utmSource;
  if (!next.utmMedium && utmMedium) next.utmMedium = utmMedium;
  if (!next.utmCampaign && utmCampaign) next.utmCampaign = utmCampaign;
  if (!next.utmContent && utmContent) next.utmContent = utmContent;
  if (!next.utmTerm && utmTerm) next.utmTerm = utmTerm;

  if (!next.landingPath) {
    next.landingPath = `${window.location.pathname}${window.location.search}`;
  }
  if (!next.referrer && document.referrer) {
    try {
      const ref = new URL(document.referrer);
      if (ref.origin !== window.location.origin) {
        next.referrer = document.referrer.slice(0, 500);
      }
    } catch {
      /* ignore */
    }
  }
  if (!next.capturedAt) {
    next.capturedAt = new Date().toISOString();
  }

  writeStored(next);
}

export function getAttributionPayload(): AttributionPayload {
  return readStored();
}

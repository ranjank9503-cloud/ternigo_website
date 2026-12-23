/** Canonical lead channels stored on deals.attribution.channel */

export const LEAD_CHANNELS = [
  "homepage",
  "planner",
  "booking",
  "manual",
];

export const MANUAL_ENTRY_SOURCES = [
  "phone",
  "whatsapp",
  "instagram",
  "partner",
  "walk_in",
  "email",
  "other",
];

const UTM_KEYS = ["utmSource", "utmMedium", "utmCampaign", "utmContent", "utmTerm"];

function cleanString(value) {
  return String(value ?? "").trim();
}

function pickUtm(raw, key) {
  const snake = key.replace(/([A-Z])/g, "_$1").toLowerCase().replace(/^utm_/, "utm_");
  const camel = key;
  const val = cleanString(raw?.[camel] ?? raw?.[snake] ?? raw?.[snake.replace("utm_", "utm")]);
  return val.slice(0, 200);
}

/** Normalize client or admin attribution payload. */
export function normalizeAttribution(raw, defaults = {}) {
  const input = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const def = defaults && typeof defaults === "object" ? defaults : {};

  let channel = cleanString(input.channel ?? def.channel).toLowerCase();
  if (!LEAD_CHANNELS.includes(channel)) {
    channel = cleanString(def.channel).toLowerCase();
  }
  if (!LEAD_CHANNELS.includes(channel)) {
    channel = "";
  }

  const manualSource = cleanString(input.manualSource ?? input.manual_source ?? def.manualSource)
    .toLowerCase()
    .replace(/\s+/g, "_");
  const safeManual = MANUAL_ENTRY_SOURCES.includes(manualSource) ? manualSource : "";

  const out = {
    ...(channel ? { channel } : {}),
    ...(channel === "manual" && safeManual ? { manualSource: safeManual } : {}),
  };

  for (const key of UTM_KEYS) {
    const val = pickUtm(input, key) || pickUtm(def, key);
    if (val) out[key] = val;
  }

  const landingPath = cleanString(input.landingPath ?? input.landing_path ?? def.landingPath);
  if (landingPath) out.landingPath = landingPath.slice(0, 500);

  const referrer = cleanString(input.referrer ?? def.referrer);
  if (referrer) out.referrer = referrer.slice(0, 500);

  const capturedAt = cleanString(input.capturedAt ?? input.captured_at ?? def.capturedAt);
  out.capturedAt = capturedAt || new Date().toISOString();

  return out;
}

export function inferChannelFromContext(sourceType, tripContext = {}) {
  const st = cleanString(sourceType).toLowerCase();
  const ctx = tripContext && typeof tripContext === "object" ? tripContext : {};
  const tripSource = cleanString(ctx.source).toLowerCase();

  if (st === "manual") return "manual";
  if (st === "booking") return "booking";
  if (st === "inquiry") {
    if (tripSource === "planner") return "planner";
    if (tripSource === "homepage") return "homepage";
    return "homepage";
  }
  return "";
}

export function buildDealAttribution({ sourceType, tripContext, attribution, manualSource }) {
  const inferred = inferChannelFromContext(sourceType, tripContext);
  const merged = normalizeAttribution(attribution, {
    channel: inferred,
    manualSource: inferred === "manual" ? manualSource : undefined,
  });
  if (!merged.channel && inferred) merged.channel = inferred;
  return merged;
}

/** Display attribution for CRM (stored or inferred from legacy deals). */
export function resolveDealAttribution(deal) {
  const stored =
    deal?.attribution && typeof deal.attribution === "object" ? deal.attribution : null;
  if (stored?.channel) {
    return normalizeAttribution(stored);
  }
  const channel = inferChannelFromContext(deal?.sourceType, deal?.tripContext);
  if (!channel) return {};
  return normalizeAttribution({ channel }, { capturedAt: deal?.createdAt });
}

export function channelLabel(channel, manualSource) {
  switch (channel) {
    case "homepage":
      return "Homepage enquiry";
    case "planner":
      return "AI planner";
    case "booking":
      return "Package booking";
    case "manual":
      if (manualSource === "phone") return "Manual · Phone";
      if (manualSource === "whatsapp") return "Manual · WhatsApp";
      if (manualSource === "instagram") return "Manual · Instagram";
      if (manualSource === "partner") return "Manual · Partner";
      if (manualSource === "walk_in") return "Manual · Walk-in";
      if (manualSource === "email") return "Manual · Email";
      return "Manual · CRM";
    default:
      return channel ? String(channel) : "Unknown";
  }
}

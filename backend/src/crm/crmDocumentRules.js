import { getSiteConfig, setSiteConfig } from "../siteConfig.js";

export const SITE_KEY = "crm_fm6_document_rules";

const DEFAULT_RULES = {
  default: {
    passportValidityMonthsAfterReturn: 6,
    requiredDocTypes: ["passport", "pan", "photo"],
    maskingNote: "ID numbers masked on staff list · full file for owner + Team Lead only",
    retentionDays: 90,
    ruleSummary: "Passport valid 6 months after return · PAN for TCS · white-bg photo",
  },
  destinations: {
    bali: {
      requiredDocTypes: ["passport", "photo"],
      ruleSummary: "Bali: passport + photo (e-VOA) · PAN if TCS applies",
    },
    europe: {
      requiredDocTypes: ["passport", "pan", "photo"],
      ruleSummary: "Schengen: passport validity + travel insurance (ops checklist)",
    },
  },
};

function slugDestination(label) {
  return String(label ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 48);
}

export async function getFm6DocumentRulesConfig() {
  const stored = await getSiteConfig(SITE_KEY);
  if (!stored || typeof stored !== "object") {
    return JSON.parse(JSON.stringify(DEFAULT_RULES));
  }
  return {
    default: { ...DEFAULT_RULES.default, ...(stored.default ?? {}) },
    destinations: { ...DEFAULT_RULES.destinations, ...(stored.destinations ?? {}) },
  };
}

export async function patchFm6DocumentRulesConfig(patch, actorId = "") {
  const current = await getFm6DocumentRulesConfig();
  const next = {
    default: patch.default ? { ...current.default, ...patch.default } : current.default,
    destinations: patch.destinations
      ? { ...current.destinations, ...patch.destinations }
      : current.destinations,
  };
  await setSiteConfig(SITE_KEY, next);
  return { rules: next, actorId };
}

/** Resolved FM6 rules for a journey destination label. */
export async function resolveDocumentRulesForDestination(destinationLabel) {
  const config = await getFm6DocumentRulesConfig();
  const slug = slugDestination(destinationLabel);
  const destOverride =
    slug && config.destinations[slug] ? config.destinations[slug] : null;
  return {
    slug,
    ...config.default,
    ...(destOverride ?? {}),
  };
}

export function maskDocumentIdentifier(value, { visibleTail = 4 } = {}) {
  const s = String(value ?? "").replace(/\s/g, "");
  if (!s) return "";
  if (s.length <= visibleTail + 2) return "***";
  return `${"*".repeat(Math.min(6, s.length - visibleTail))}${s.slice(-visibleTail)}`;
}
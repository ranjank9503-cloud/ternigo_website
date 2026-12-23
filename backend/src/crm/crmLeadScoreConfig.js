import { getSiteConfig, setSiteConfig } from "../siteConfig.js";

const SITE_KEY = "crm_lead_score_weights";

export const DEFAULT_LEAD_SCORE_WEIGHTS = {
  qualifyThreshold: 50,
  budget: {
    "35k-50k": 18,
    "50k-85k": 28,
    "85k-1.5L": 42,
    "1.5L+": 58,
    default: 22,
  },
  destination: {
    Maldives: 18,
    Europe: 16,
    "Luxury Bali": 14,
    Dubai: 10,
    Thailand: 8,
    Vietnam: 8,
    "Sri Lanka": 8,
    Bali: 6,
    default: 8,
  },
  persona: {
    Honeymoon: 12,
    Family: 10,
    Group: 10,
    Solo: 6,
    default: 6,
  },
  urgency: {
    days14: 18,
    days30: 14,
    days60: 8,
    days90: 4,
  },
  flightsBooked: 15,
  pax4: 8,
  pax3: 5,
  tierHotMin: 80,
  tierWarmMin: 50,
};

function mergeWeights(raw) {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_LEAD_SCORE_WEIGHTS };
  return {
    ...DEFAULT_LEAD_SCORE_WEIGHTS,
    ...raw,
    budget: { ...DEFAULT_LEAD_SCORE_WEIGHTS.budget, ...(raw.budget ?? {}) },
    destination: { ...DEFAULT_LEAD_SCORE_WEIGHTS.destination, ...(raw.destination ?? {}) },
    persona: { ...DEFAULT_LEAD_SCORE_WEIGHTS.persona, ...(raw.persona ?? {}) },
    urgency: { ...DEFAULT_LEAD_SCORE_WEIGHTS.urgency, ...(raw.urgency ?? {}) },
  };
}

export async function getLeadScoreWeights() {
  const stored = await getSiteConfig(SITE_KEY);
  return mergeWeights(stored);
}

export async function setLeadScoreWeights(weights) {
  const merged = mergeWeights(weights);
  await setSiteConfig(SITE_KEY, merged);
  return merged;
}
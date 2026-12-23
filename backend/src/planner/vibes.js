/** Quick vibe check options (Mindtrip-style); `theme` must match catalog package themes when possible. */
export const PLANNER_VIBES = [
  {
    id: "nightlife",
    label: "Big nightlife + clubs",
    theme: "Young Professional",
    keywords: ["bachelor", "bachelors", "party", "nightlife", "night club", "pub crawl"],
  },
  {
    id: "luxury_chill",
    label: "Luxury chill (resort/spa)",
    theme: "Couple / Honeymoon",
    keywords: ["luxury", "spa", "resort", "honeymoon", "romantic", "beach", "wife", "husband"],
  },
  {
    id: "nature",
    label: "Nature + outdoors",
    theme: "Experience Seeker",
    keywords: ["nature", "trek", "hike", "outdoors", "adventure"],
  },
  {
    id: "culture",
    label: "Culture + food",
    theme: "Experience Seeker",
    keywords: ["culture", "food", "temple", "heritage"],
  },
  {
    id: "family",
    label: "Family-friendly",
    theme: "Family Vacation",
    keywords: ["family", "kids", "children"],
  },
  {
    id: "budget",
    label: "Budget-friendly",
    theme: "First-Time International",
    keywords: ["budget", "cheap", "affordable"],
  },
];

export function vibeById(id) {
  return PLANNER_VIBES.find((v) => v.id === id);
}

export function inferVibeIdFromText(text) {
  const lower = String(text ?? "").toLowerCase();
  if (/\b(wife|husband|honeymoon|romantic|anniversary|couple)\b/.test(lower)) {
    return "luxury_chill";
  }
  if (/\b(family|kids|children)\b/.test(lower)) {
    return "family";
  }
  for (const vibe of PLANNER_VIBES) {
    if (vibe.keywords.some((kw) => lower.includes(kw))) return vibe.id;
  }
  return undefined;
}

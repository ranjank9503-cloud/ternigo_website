const BUDGET_LABELS = {
  under_50k: "Under ₹50k",
  "50_100k": "₹50k–1L",
  "100_200k": "₹1L–2L",
  "200k_plus": "₹2L+",
};

function cleanString(value) {
  return String(value ?? "").trim();
}

function cleanSlots(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const slots = {};
  const stringKeys = [
    "packageSlug",
    "destinationSlug",
    "durationLabel",
    "travelStyle",
    "startDate",
    "initialMessage",
    "vibeId",
    "originCity",
    "budgetBand",
    "month",
  ];
  for (const key of stringKeys) {
    if (raw[key] != null && String(raw[key]).trim()) {
      slots[key] = String(raw[key]).trim();
    }
  }
  if (raw.packageSlug) {
    slots.packageSlug = String(raw.packageSlug).trim().toLowerCase();
  }
  if (raw.dayCount != null && raw.dayCount !== "") {
    const n = Number(raw.dayCount);
    if (Number.isFinite(n) && n > 0) slots.dayCount = Math.round(n);
  }
  if (raw.travelers != null && raw.travelers !== "") {
    const n = Number(raw.travelers);
    if (Number.isFinite(n) && n > 0) slots.travelers = Math.round(n);
  }
  return slots;
}

/** Normalize API / stored trip context from planner or homepage enquiry. */
export function normalizeTripContext(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const source = cleanString(raw.source);
  const slots = cleanSlots(raw.slots);
  const dayCountRaw = raw.dayCount ?? slots.dayCount;
  let dayCount = null;
  if (dayCountRaw != null && dayCountRaw !== "") {
    const n = Number(dayCountRaw);
    if (Number.isFinite(n) && n > 0) dayCount = Math.round(n);
  }

  const ctx = {};
  if (source === "planner" || source === "homepage") ctx.source = source;
  const plannerMessage = cleanString(raw.plannerMessage ?? raw.initialMessage ?? slots.initialMessage);
  if (plannerMessage) ctx.plannerMessage = plannerMessage;
  const userNotes = cleanString(raw.userNotes);
  if (userNotes) ctx.userNotes = userNotes;
  if (dayCount) ctx.dayCount = dayCount;
  if (Object.keys(slots).length > 0) ctx.slots = slots;
  return ctx;
}

function isEmptyContext(ctx) {
  return !ctx || typeof ctx !== "object" || Object.keys(ctx).length === 0;
}

/** Reconstruct planner context from legacy multi-line enquiry notes. */
export function parseTripContextFromNotes(notes) {
  const text = String(notes ?? "").trim();
  if (!text) return {};

  const structuredPrefixes = [
    "Planner:",
    "Package:",
    "Duration:",
    "Travellers:",
    "Budget:",
    "When:",
    "Start:",
  ];
  const lines = text.split("\n");
  const slots = {};
  const freeform = [];
  let plannerMessage = "";
  let dayCount = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("Planner: ")) {
      plannerMessage = trimmed.slice("Planner: ".length).trim();
      continue;
    }
    if (trimmed.startsWith("Package: ")) {
      slots.packageSlug = trimmed.slice("Package: ".length).trim().toLowerCase();
      continue;
    }
    if (trimmed.startsWith("Duration: ")) {
      const match = trimmed.match(/(\d+)/);
      if (match) dayCount = Number(match[1]);
      continue;
    }
    if (trimmed.startsWith("Travellers: ")) {
      const n = Number(trimmed.slice("Travellers: ".length).trim());
      if (Number.isFinite(n) && n > 0) slots.travelers = Math.round(n);
      continue;
    }
    if (trimmed.startsWith("Budget: ")) {
      const label = trimmed.slice("Budget: ".length).trim();
      const band = Object.entries(BUDGET_LABELS).find(([, v]) => v === label)?.[0];
      slots.budgetBand = band ?? label;
      continue;
    }
    if (trimmed.startsWith("When: ")) {
      slots.month = trimmed.slice("When: ".length).trim();
      continue;
    }
    if (trimmed.startsWith("Start: ")) {
      slots.startDate = trimmed.slice("Start: ".length).trim();
      continue;
    }
    if (!structuredPrefixes.some((p) => trimmed.startsWith(p))) {
      freeform.push(trimmed);
    }
  }

  if (!plannerMessage && !Object.keys(slots).length && !dayCount && !freeform.length) {
    return {};
  }

  const ctx = { source: "planner" };
  if (plannerMessage) ctx.plannerMessage = plannerMessage;
  if (dayCount) ctx.dayCount = dayCount;
  if (Object.keys(slots).length) ctx.slots = slots;
  if (freeform.length) ctx.userNotes = freeform.join("\n");
  return normalizeTripContext(ctx);
}

export function resolveTripContext({ tripContext, notes }) {
  const normalized = normalizeTripContext(tripContext);
  if (!isEmptyContext(normalized)) return normalized;
  return parseTripContextFromNotes(notes);
}

/** @typedef {'pick_destination' | 'pick_duration' | 'pick_travel_style'} PlannerQuestionId */

/**
 * @typedef {object} PlannerSlots
 * @property {string} [packageSlug]
 * @property {string} [destinationSlug]
 * @property {number} [dayCount]
 * @property {string} [durationLabel]
 * @property {string} [travelStyle]
 * @property {string} [startDate]
 * @property {string} [initialMessage]
 * @property {string} [vibeId]
 * @property {string} [originCity]
 * @property {number} [travelers]
 * @property {string} [budgetBand]
 * @property {string} [month]
 */

export function emptySlots() {
  return {};
}

export function normalizeSlots(raw = {}) {
  const slots = { ...raw };
  if (slots.packageSlug) slots.packageSlug = String(slots.packageSlug).trim().toLowerCase();
  if (slots.destinationSlug) {
    slots.destinationSlug = String(slots.destinationSlug).trim().toLowerCase();
  }
  if (slots.dayCount !== undefined && slots.dayCount !== null && slots.dayCount !== "") {
    const n = Number(slots.dayCount);
    if (!Number.isNaN(n) && n > 0) slots.dayCount = Math.min(21, Math.max(1, Math.round(n)));
    else delete slots.dayCount;
  }
  if (slots.durationLabel) slots.durationLabel = String(slots.durationLabel).trim();
  if (slots.travelStyle) slots.travelStyle = String(slots.travelStyle).trim();
  if (slots.startDate) {
    const d = String(slots.startDate).trim();
    slots.startDate = /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : undefined;
  }
  if (slots.initialMessage) slots.initialMessage = String(slots.initialMessage).trim();
  if (slots.vibeId) slots.vibeId = String(slots.vibeId).trim();
  if (slots.originCity) slots.originCity = String(slots.originCity).trim();
  if (slots.budgetBand) slots.budgetBand = String(slots.budgetBand).trim();
  if (slots.month) slots.month = String(slots.month).trim();
  if (slots.travelers !== undefined && slots.travelers !== null && slots.travelers !== "") {
    const n = Number(slots.travelers);
    if (!Number.isNaN(n) && n > 0) slots.travelers = Math.min(99, Math.round(n));
    else delete slots.travelers;
  }
  return slots;
}

/** Minimum funnel before auto-picking destination */
export function slotsReadyForShortlist(slots) {
  return Boolean(slots.initialMessage?.trim() && slots.vibeId);
}

export function slotsReadyForCompose(slots, { namedDestination = false } = {}) {
  const whenKnown = Boolean(
    slots.durationLabel || slots.dayCount || slots.month || slots.startDate,
  );
  const base = Boolean(slots.packageSlug && slots.dayCount && slots.travelers);
  if (namedDestination) {
    return base;
  }
  return Boolean(base && slots.budgetBand && whenKnown);
}

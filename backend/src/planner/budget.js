export const BUDGET_BANDS = [
  { id: "under_50k", label: "Under ₹50k / person", min: 0, max: 50000 },
  { id: "50_100k", label: "₹50k – ₹1L / person", min: 50000, max: 100000 },
  { id: "100_200k", label: "₹1L – ₹2L / person", min: 100000, max: 200000 },
  { id: "200k_plus", label: "₹2L+ / person", min: 200000, max: Infinity },
];

export function budgetBandById(id) {
  return BUDGET_BANDS.find((b) => b.id === id);
}

export function packageMatchesBudgetBand(packagePrice, bandId) {
  if (!bandId || packagePrice == null) return true;
  const band = budgetBandById(bandId);
  if (!band) return true;
  const price = Number(packagePrice);
  if (Number.isNaN(price)) return true;
  return price >= band.min && price < band.max;
}

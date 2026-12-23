import type { ItineraryMealType } from "@/lib/api";
import { MEAL_TYPE_LABELS } from "@/lib/itineraryMeta";

const MEAL_ORDER: ItineraryMealType[] = ["breakfast", "lunch", "dinner"];

function mealFlags(
  partial: Partial<Record<ItineraryMealType, boolean>>,
): Record<ItineraryMealType, boolean> {
  return {
    breakfast: false,
    lunch: false,
    dinner: false,
    snack: false,
    other: false,
    ...partial,
  };
}

/** Map a hotel meal plan label to included meals (hotel / property setting). */
export function mealsIncludedByMealPlan(plan: string | undefined): Record<ItineraryMealType, boolean> {
  const none = mealFlags({});
  const p = String(plan ?? "").trim().toLowerCase();
  if (!p) return none;

  if (p.includes("all-inclusive") || p.includes("all inclusive")) {
    return mealFlags({ breakfast: true, lunch: true, dinner: true });
  }
  if (p.includes("full board")) {
    return mealFlags({ breakfast: true, lunch: true, dinner: true });
  }
  if (p.includes("half board") || /\bhb\b/.test(p)) {
    return mealFlags({ breakfast: true, dinner: true });
  }
  if (
    p.includes("bed & breakfast") ||
    p.includes("bed and breakfast") ||
    p.includes("breakfast") ||
    p === "b&b"
  ) {
    return mealFlags({ breakfast: true });
  }
  if (p.includes("room only")) {
    return none;
  }

  return mealFlags({
    breakfast: p.includes("breakfast"),
    lunch: p.includes("lunch"),
    dinner: p.includes("dinner"),
  });
}

export function formatMealInclusionSummary(plan: string | undefined): { meal: ItineraryMealType; included: boolean }[] {
  const flags = mealsIncludedByMealPlan(plan);
  return MEAL_ORDER.map((meal) => ({ meal, included: flags[meal] }));
}

export function mealInclusionLabel(included: boolean): string {
  return included ? "Included" : "Not included";
}

export { MEAL_TYPE_LABELS, MEAL_ORDER };

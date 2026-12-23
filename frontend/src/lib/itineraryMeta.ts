import type { ItineraryInclusion, ItineraryMealType } from "@/lib/api";
import type { ItineraryLibraryItemType } from "@/lib/adminApi";

export const LIBRARY_TYPE_LABELS: Record<ItineraryLibraryItemType, string> = {
  place: "Place / sight",
  hotel: "Hotel / stay",
  activity: "Activity",
  restaurant: "Meal",
  transport: "Transport",
};

export const INCLUSION_LABELS: Record<ItineraryInclusion, string> = {
  included: "Included in package",
  optional: "Optional add-on",
};

export const MEAL_TYPE_LABELS: Record<ItineraryMealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
  other: "Other",
};

export const TIME_SLOT_LABELS: Record<
  import("@/lib/api").ItineraryTimeSlot,
  string
> = {
  morning: "Morning",
  noon: "Noon",
  evening: "Evening",
  full_day: "Full day",
  morning_to_noon: "Morning to noon",
  noon_to_evening: "Noon to evening",
  morning_to_evening: "Morning to evening",
};

export const TIME_SLOT_ORDER: import("@/lib/api").ItineraryTimeSlot[] = [
  "morning",
  "morning_to_noon",
  "noon",
  "noon_to_evening",
  "evening",
  "morning_to_evening",
  "full_day",
];

export const TRANSPORT_LABELS: Record<
  import("@/lib/api").RouteTransportMode,
  string
> = {
  ferry: "Ferry",
  flight: "Flight",
  car: "Car",
  train: "Train",
  boat: "Boat",
};

export function activityTimeLabel(activity: {
  time?: string;
  timeSlot?: import("@/lib/api").ItineraryTimeSlot;
}) {
  if (activity.time?.trim()) return activity.time.trim();
  if (activity.timeSlot) return TIME_SLOT_LABELS[activity.timeSlot];
  return "";
}

export function supportsInclusion(type: ItineraryLibraryItemType) {
  return type === "activity" || type === "restaurant";
}

/** Items pickable for an included slot on a day (excludes hotels and optional add-ons). */
export function libraryItemForIncludedPicker(item: {
  type: ItineraryLibraryItemType;
  inclusion?: ItineraryInclusion;
}) {
  if (item.type === "hotel") return false;
  return (item.inclusion ?? "included") !== "optional";
}

/** Items pickable as optional add-ons. */
export function libraryItemForOptionalPicker(item: { inclusion?: ItineraryInclusion }) {
  return item.inclusion === "optional";
}

export function libraryItemForHotelPicker(item: { type: ItineraryLibraryItemType }) {
  return item.type === "hotel";
}

export function supportsMealType(type: ItineraryLibraryItemType) {
  return type === "restaurant";
}

export function inclusionLabel(inclusion?: ItineraryInclusion) {
  return INCLUSION_LABELS[inclusion ?? "included"];
}

export function mealTypeLabel(mealType?: ItineraryMealType) {
  return mealType ? MEAL_TYPE_LABELS[mealType] : "—";
}

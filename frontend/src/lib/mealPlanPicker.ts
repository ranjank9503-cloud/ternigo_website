import type { ItineraryLibraryItem } from "@/lib/adminApi";
import type { ItineraryActivity } from "@/lib/api";
import type { HotelRoomOption } from "@/lib/hotelStayOptions";
import { MEAL_PLAN_OPTIONS } from "@/lib/propertyProfileDefaults";

export function mealPlansForRoom(
  roomName: string | undefined,
  rooms: HotelRoomOption[],
): string[] {
  if (!roomName) return [];
  const room = rooms.find((r) => r.name === roomName);
  return room?.mealPlans ?? [];
}

export type MealPlanPickerOption = {
  plan: string;
  /** Selectable while building the itinerary. */
  offered: boolean;
  /** Configured on this hotel / room (from Hotels & resorts). */
  configured: boolean;
};

/** Meal plans configured on the hotel (one room or union across rooms). */
export function hotelOfferedMealPlans(
  rooms: HotelRoomOption[],
  roomTypeName?: string,
): string[] {
  if (!rooms.length) return [];
  if (roomTypeName) {
    return mealPlansForRoom(roomTypeName, rooms);
  }
  const union = new Set<string>();
  for (const room of rooms) {
    for (const plan of room.mealPlans) union.add(plan);
  }
  return [...union];
}

export function buildMealPlanPickerOptions(
  rooms: HotelRoomOption[],
  roomTypeName?: string,
): MealPlanPickerOption[] {
  const configuredSet = new Set(hotelOfferedMealPlans(rooms, roomTypeName));

  return MEAL_PLAN_OPTIONS.map((plan) => ({
    plan,
    offered: true,
    configured: configuredSet.size === 0 || configuredSet.has(plan),
  }));
}

export function defaultMealPlanForRoom(
  rooms: HotelRoomOption[],
  roomTypeName: string,
): string | undefined {
  const plans = mealPlansForRoom(roomTypeName, rooms);
  return plans[0];
}

export function coerceMealPlanForRoom(
  rooms: HotelRoomOption[],
  roomTypeName: string,
  current?: string,
): string | undefined {
  const plans = mealPlansForRoom(roomTypeName, rooms);
  if (!plans.length) return current;
  if (current && plans.includes(current)) return current;
  return plans[0];
}

export function defaultStayFieldsFromLibraryHotel(
  item: ItineraryLibraryItem,
): Partial<ItineraryActivity> {
  if (item.type !== "hotel" || !item.roomTypes?.length) return {};
  const firstRoom = item.roomTypes[0];
  const roomTypeName = firstRoom.name;
  const rooms: HotelRoomOption[] = item.roomTypes.map((room) => ({
    name: room.name,
    description: room.description,
    images: undefined,
    mealPlans: room.mealPlans ?? [],
    tentativePrice: room.tentativePrice,
  }));
  const mealPlan = defaultMealPlanForRoom(rooms, roomTypeName);
  return {
    roomTypeName,
    roomDescription: firstRoom.description,
    ...(item.stayTier ? {} : { stayTier: roomTypeName }),
    stayPrice: firstRoom.tentativePrice,
    ...(mealPlan ? { mealPlan } : {}),
  };
}

export function stayPatchForRoomSelection(
  roomTypeName: string | undefined,
  rooms: HotelRoomOption[],
  activity: ItineraryActivity,
): Partial<ItineraryActivity> {
  if (!roomTypeName) {
    return {
      roomTypeName: undefined,
      mealPlan: undefined,
      roomDescription: undefined,
      roomGallery: undefined,
    };
  }
  const room = rooms.find((r) => r.name === roomTypeName);
  const mealPlan = coerceMealPlanForRoom(rooms, roomTypeName, activity.mealPlan);
  const roomGallery =
    room?.images?.map((u) => u.trim()).filter(Boolean).length
      ? [...new Set(room.images.map((u) => u.trim()).filter(Boolean))]
      : undefined;
  return {
    roomTypeName,
    stayTier: room?.name ?? activity.stayTier,
    mealPlan,
    stayPrice: room?.tentativePrice,
    roomDescription: room?.description,
    roomGallery,
  };
}

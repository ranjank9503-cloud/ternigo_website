import type { PropertyProfile } from "@/lib/adminApi";
import { MONTH_OPTIONS } from "@/lib/destinationProfileDefaults";

export { MONTH_OPTIONS };

export const PROPERTY_STAR_CATEGORIES = [
  "3 star",
  "4 star",
  "5 star",
  "Luxury",
  "Boutique",
] as const;

export const MEAL_PLAN_OPTIONS = [
  "Room Only",
  "Bed & Breakfast",
  "Half Board",
  "Full Board",
  "All-Inclusive",
] as const;

export function emptyPropertyRoomType(): PropertyProfile["roomTypes"][number] {
  return {
    name: "",
    description: "",
    images: [],
    video: "",
    amenities: [],
    mealPlans: [],
  };
}

export function emptyPropertyProfile(): PropertyProfile {
  return {
    slug: "",
    destinationSlug: "",
    name: "",
    cityName: "",
    place: "",
    description: "",
    category: "",
    subCategory: [],
    vibes: [],
    thumbnailImage: "",
    heroImages: [],
    propertyVideo: "",
    virtualTourUrl: "",
    travellerStories: [],
    roomTypes: [emptyPropertyRoomType()],
    specialOffers: "",
    inclusions: [],
    exclusions: [],
    addOns: [],
    mapLocation: undefined,
    nearestAirport: "",
    transferDetails: [],
    facilities: [],
    activities: [],
    attractionsNearby: [],
    bestTimeToVisit: [],
    propertyPolicy: {},
    houseRules: [],
    live: true,
  };
}

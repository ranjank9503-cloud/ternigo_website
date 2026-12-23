/**
 * Enrichment helpers for destination-library-seed.json
 * (images, room types, galleries, activity duration/includes).
 */

import { REMOVED_UNSPLASH_IDS, unsplashImageUrl } from "../src/unsplashMedia.js";

export function img(id) {
  return unsplashImageUrl(id);
}

function cleanPhotoIds(ids) {
  return ids.filter((id) => !REMOVED_UNSPLASH_IDS.has(id));
}

/** @type {Record<string, { hotels: string[]; activities: string[] }>} */
export const DESTINATION_IMAGES = {
  "sri-lanka": {
    hotels: cleanPhotoIds([
      "photo-1582719478250-c89cae4dc85b",
      "photo-1542314831-068cd1dbfeeb",
      "photo-1571896349842-33c89424de2d",
      "photo-1566073771259-6a8506099945",
      "photo-1520250497591-112f2f40a3f4",
      "photo-1618773928121-c32242e63f39",
      "photo-1564501049412-61c2a3083791",
      "photo-1631049307264-da0ec9d70304",
    ]),
    activities: cleanPhotoIds([
      "photo-1477587458883-47145ed94245",
      "photo-1516426122078-c23e76319801",
      "photo-1500530855697-b586d89ba3ee",
      "photo-1544551763-46a013bb70d5",
      "photo-1469854523086-cc02fe5d8800",
      "photo-1504674900247-0877df9cc836",
      "photo-1551632811-561732d1e306",
      "photo-1464822759023-fed622ff2c3b",
    ]),
  },
  maldives: {
    hotels: cleanPhotoIds([
      "photo-1514282401047-d79a71a590e8",
      "photo-1573843981267-be1999ff37cd",
      "photo-1582719508461-905c673771fd",
      "photo-1520250497591-112f2f40a3f4",
      "photo-1566073771259-6a8506099945",
      "photo-1571896349842-33c89424de2d",
    ]),
    activities: cleanPhotoIds([
      "photo-1544551763-46a013bb70d5",
      "photo-1559827260-dc66d52bef19",
      "photo-1507525428034-b723cf961d3e",
      "photo-1582719478250-c89cae4dc85b",
      "photo-1514282401047-d79a71a590e8",
      "photo-1573843981267-be1999ff37cd",
      "photo-1559827260-dc66d52bef19",
      "photo-1436491865332-7a61a109cc05",
    ]),
  },
  bali: {
    hotels: cleanPhotoIds([
      "photo-1537996194471-e657df975ab4",
      "photo-1571896349842-33c89424de2d",
      "photo-1582719478250-c89cae4dc85b",
      "photo-1551882547-ff40c63fe5fa",
      "photo-1566073771259-6a8506099945",
      "photo-1618773928121-c32242e63f39",
      "photo-1520250497591-112f2f40a3f4",
      "photo-1542314831-068cd1dbfeeb",
      "photo-1564501049412-61c2a3083791",
      "photo-1631049307264-da0ec9d70304",
    ]),
    activities: cleanPhotoIds([
      "photo-1537996194471-e657df975ab4",
      "photo-1507525428034-b723cf961d3e",
      "photo-1544551763-46a013bb70d5",
      "photo-1551632811-561732d1e306",
    ]),
  },
  vietnam: {
    hotels: cleanPhotoIds([
      "photo-1528127269322-539801943592",
      "photo-1566073771259-6a8506099945",
      "photo-1582719478250-c89cae4dc85b",
      "photo-1571896349842-33c89424de2d",
      "photo-1520250497591-112f2f40a3f4",
      "photo-1618773928121-c32242e63f39",
      "photo-1564501049412-61c2a3083791",
      "photo-1542314831-068cd1dbfeeb",
      "photo-1631049307264-da0ec9d70304",
    ]),
    activities: cleanPhotoIds([
      "photo-1528127269322-539801943592",
      "photo-1504674900247-0877df9cc836",
      "photo-1469854523086-cc02fe5d8800",
      "photo-1477587458883-47145ed94245",
      "photo-1552465011-b4e21bf6e79a",
      "photo-1500530855697-b586d89ba3ee",
      "photo-1516426122078-c23e76319801",
      "photo-1464822759023-fed622ff2c3b",
      "photo-1507525428034-b723cf961d3e",
    ]),
  },
  thailand: {
    hotels: cleanPhotoIds([
      "photo-1552465011-b4e21bf6e79a",
      "photo-1566073771259-6a8506099945",
      "photo-1618773928121-c32242e63f39",
      "photo-1571896349842-33c89424de2d",
      "photo-1582719478250-c89cae4dc85b",
      "photo-1520250497591-112f2f40a3f4",
      "photo-1544551763-46a013bb70d5",
      "photo-1564501049412-61c2a3083791",
      "photo-1631049307264-da0ec9d70304",
    ]),
    activities: cleanPhotoIds([
      "photo-1544551763-46a013bb70d5",
      "photo-1552465011-b4e21bf6e79a",
      "photo-1477587458883-47145ed94245",
      "photo-1504674900247-0877df9cc836",
      "photo-1544161515-4ab6ce6db949",
      "photo-1559827260-dc66d52bef19",
      "photo-1469854523086-cc02fe5d8800",
    ]),
  },
};

const HOTEL_ROOM_TYPES = [
  {
    roomType: "Deluxe Room",
    roomDetails: "38–45 sqm, king bed, garden or city view, rain shower, minibar, daily housekeeping.",
    upgradeTitle: "Upgrade to Premier Room with balcony",
    upgradePrice: 12500,
  },
  {
    roomType: "Premier Room",
    roomDetails: "48–55 sqm, king or twin, partial sea or valley view, bathtub + shower, Nespresso.",
    upgradeTitle: "Upgrade to Suite with lounge access",
    upgradePrice: 18500,
  },
  {
    roomType: "Junior Suite",
    roomDetails: "60–72 sqm, separate sitting area, king bed, premium linens, twice-daily turndown.",
    upgradeTitle: "Upgrade to One-Bedroom Suite with pool access",
    upgradePrice: 24000,
  },
  {
    roomType: "Pool Villa",
    roomDetails: "90–110 sqm, private plunge pool, outdoor sala, king bed, butler on call.",
    upgradeTitle: "Upgrade to Beachfront Pool Villa",
    upgradePrice: 42000,
  },
  {
    roomType: "Overwater Villa",
    roomDetails: "120–140 sqm, direct lagoon access, glass floor panel, outdoor shower, sunset deck.",
    upgradeTitle: "Upgrade to Overwater Villa with private pool",
    upgradePrice: 68000,
  },
  {
    roomType: "Garden Pavilion",
    roomDetails: "75 sqm standalone pavilion, king bed, veranda, outdoor bathtub, forest views.",
    upgradeTitle: "Upgrade to Cliff Pavilion with infinity pool",
    upgradePrice: 55000,
  },
  {
    roomType: "Heritage Chamber",
    roomDetails: "42 sqm in restored wing, antique furnishings, courtyard or fort view, heritage breakfast.",
    upgradeTitle: "Upgrade to Grand Chamber with private terrace",
    upgradePrice: 16500,
  },
  {
    roomType: "Boutique Studio",
    roomDetails: "32 sqm designer studio, queen/king, walk-in shower, curated local art.",
    upgradeTitle: "Upgrade to Loft Suite with rooftop access",
    upgradePrice: 9800,
  },
  {
    roomType: "Safari Tent",
    roomDetails: "52 sqm luxury cocoon tent, king bed, en-suite, teak deck, star-bed option.",
    upgradeTitle: "Upgrade to Family Cocoon with plunge pool",
    upgradePrice: 32000,
  },
  {
    roomType: "Wellness Retreat Room",
    roomDetails: "50 sqm, yoga mat & meditation corner, organic amenities, sunrise-facing balcony.",
    upgradeTitle: "Upgrade to Wellness Suite with in-room treatment sala",
    upgradePrice: 21000,
  },
];

const ACTIVITY_DURATIONS = [
  "3 hours",
  "4 hours",
  "5 hours",
  "6 hours",
  "7 hours",
  "8 hours",
  "Full day (9–10 hours)",
  "Half day (4–5 hours)",
  "2.5 hours",
  "10 hours",
];

const ACTIVITY_INCLUDES = [
  ["Licensed English-speaking guide", "Hotel pickup & drop-off", "Bottled water", "Entrance fees"],
  ["Private air-conditioned vehicle", "Guide", "Snacks", "Insurance"],
  ["Boat transfers", "Snorkeling gear", "Life jackets", "Light lunch"],
  ["Expert naturalist", "Park permits", "Jeep safari", "Picnic breakfast"],
  ["Cooking ingredients", "Recipe booklet", "Lunch", "Market tour"],
  ["Temple sarong/cover", "Guide", "Drinking water", "Tips for local staff pooled"],
  ["Bicycle rental", "Helmet", "Support vehicle", "Refreshments"],
  ["Speedboat crew", "National park fees", "Beach BBQ", "Towels"],
  ["Spa amenities", "Herbal drinks", "Locker", "Couples treatment room"],
  ["Train tickets (reserved)", "Guide at stations", "Packed breakfast", "Photo stops"],
];

function galleryFor(pool, index) {
  const ids = [
    pool[index % pool.length],
    pool[(index + 1) % pool.length],
    pool[(index + 2) % pool.length],
  ];
  return [...new Set(ids)].map((id) => img(id));
}

function hotelHighlights(name, location) {
  return [
    `Check-in from 2:00 PM at ${location.split(",")[0]}`,
    "Daily breakfast included unless noted",
    "Wi‑Fi and resort taxes as per property policy",
    `Representative stay: ${name}`,
  ];
}

function activityHighlights(duration, includes) {
  return [`Duration: ${duration}`, `Includes: ${includes.slice(0, 3).join(", ")}`];
}

export function enrichDestinationSeed(seed) {
  const destinations = (seed.destinations ?? []).map((dest) => {
    const slug = dest.slug;
    const pools = DESTINATION_IMAGES[slug] ?? DESTINATION_IMAGES.thailand;

    const hotels = (dest.hotels ?? []).map((hotel, index) => {
      const room = HOTEL_ROOM_TYPES[index % HOTEL_ROOM_TYPES.length];
      const imageId = pools.hotels[index % pools.hotels.length];
      const highlights = hotel.highlights ?? hotelHighlights(hotel.name, hotel.location);
      return {
        ...hotel,
        ...room,
        mealPlan: hotel.mealPlan ?? "breakfast",
        highlights,
        image: hotel.image ?? imageId,
        gallery: hotel.gallery ?? galleryFor(pools.hotels, index),
      };
    });

    const activities = (dest.activities ?? []).map((activity, index) => {
      const duration = activity.duration ?? ACTIVITY_DURATIONS[index % ACTIVITY_DURATIONS.length];
      const includes = activity.includes ?? ACTIVITY_INCLUDES[index % ACTIVITY_INCLUDES.length];
      const imageId = pools.activities[index % pools.activities.length];
      const highlights = activity.highlights ?? activityHighlights(duration, includes);
      return {
        ...activity,
        duration,
        includes,
        highlights,
        image: activity.image ?? imageId,
        gallery: activity.gallery ?? galleryFor(pools.activities, index),
      };
    });

    return { ...dest, hotels, activities };
  });

  return { destinations };
}

export function buildHotelDescription(hotel) {
  const parts = [];
  if (hotel.description) parts.push(hotel.description);
  if (hotel.roomType) {
    parts.push(`Room category: ${hotel.roomType}. ${hotel.roomDetails ?? ""}`.trim());
  }
  if (hotel.mealPlan) parts.push(`Meal plan: ${hotel.mealPlan}.`);
  if (Array.isArray(hotel.highlights) && hotel.highlights.length) {
    parts.push(`Highlights: ${hotel.highlights.join(" • ")}`);
  }
  return parts.join("\n\n");
}

export function buildActivityDescription(activity) {
  const parts = [];
  if (activity.description) parts.push(activity.description);
  if (activity.duration) parts.push(`Duration: ${activity.duration}.`);
  if (Array.isArray(activity.includes) && activity.includes.length) {
    parts.push(`Includes: ${activity.includes.join(" • ")}`);
  }
  if (Array.isArray(activity.highlights) && activity.highlights.length) {
    parts.push(activity.highlights.join(" • "));
  }
  return parts.join("\n\n");
}

export function resolveImageUrl(value) {
  if (!value) return undefined;
  const s = String(value).trim();
  if (s.startsWith("http")) return s;
  return img(s);
}

#!/usr/bin/env node
/**
 * Regenerate backend/data/itinerary-library.json with a rich demo library.
 * Destination hotels & activities: edit data/destination-library-seed.json
 * (10 hotels + 10 activities each for Sri Lanka, Maldives, Bali, Vietnam, Thailand).
 *
 *   npm run generate:library
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildActivityDescription,
  buildHotelDescription,
  enrichDestinationSeed,
  img,
  resolveImageUrl,
} from "./destination-library-enrichment.mjs";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");

const TIME_SLOT_LABELS = {
  morning: "Morning",
  morning_to_noon: "Morning to noon",
  morning_to_evening: "Morning to evening",
  noon: "Noon",
  noon_to_evening: "Afternoon",
  afternoon: "Afternoon",
  evening: "Evening",
  full_day: "Full day",
};

/** Replaced by destination-library-seed.json (10 hotels + 10 activities each). */
const SUPERSEDED_ITEM_IDS = new Set([
  "place-halong-bay",
  "hotel-boutique-ubud",
  "th-hotel-amanpuri",
  "th-hotel-banyan-tree",
  "th-activity-phi-phi",
  "th-activity-thai-cooking",
  "th-activity-sunset-cruise",
  "th-place-grand-palace",
  "mv-hotel-overwater",
  "mv-activity-snorkel",
  "lk-activity-tea-trails",
]);

function galleryUrls(hotelOrActivity) {
  const raw = hotelOrActivity.gallery ?? [];
  const urls = raw.map((entry) => resolveImageUrl(entry)).filter(Boolean);
  return urls.length ? urls : undefined;
}

function itemsFromDestinationSeed(seed) {
  const out = [];
  for (const dest of seed.destinations ?? []) {
    const prefix = String(dest.slug ?? "").trim();
    if (!prefix) continue;

    (dest.hotels ?? []).forEach((hotel, index) => {
      const id = `${prefix}-hotel-${String(index + 1).padStart(2, "0")}`;
      const imageUrl = resolveImageUrl(hotel.image ?? hotel.imageUrl);
      const gallery = galleryUrls(hotel);
      out.push({
        id,
        type: "hotel",
        name: hotel.name,
        location: hotel.location,
        defaultTime: "Afternoon",
        defaultTimeSlot: "noon_to_evening",
        description: buildHotelDescription(hotel),
        ...(hotel.stayTier ? { stayTier: hotel.stayTier } : {}),
        ...(hotel.upgradeTitle ? { upgradeTitle: hotel.upgradeTitle } : {}),
        ...(hotel.upgradePrice ? { upgradePrice: hotel.upgradePrice } : {}),
        ...(imageUrl ? { imageUrl } : {}),
        ...(gallery ? { gallery } : {}),
        mealType: hotel.mealPlan ?? hotel.mealType ?? "breakfast",
        inclusion: "included",
      });
    });

    (dest.activities ?? []).forEach((activity, index) => {
      const slot = activity.defaultTimeSlot ?? "morning";
      const id = `${prefix}-activity-${String(index + 1).padStart(2, "0")}`;
      const inclusion = activity.inclusion === "optional" ? "optional" : "included";
      const imageUrl = resolveImageUrl(activity.image ?? activity.imageUrl);
      const gallery = galleryUrls(activity);
      out.push({
        id,
        type: "activity",
        name: activity.name,
        location: activity.location,
        defaultTime: TIME_SLOT_LABELS[slot] ?? "Morning",
        defaultTimeSlot: slot,
        description: buildActivityDescription(activity),
        ...(imageUrl ? { imageUrl } : {}),
        ...(gallery ? { gallery } : {}),
        inclusion,
        ...(activity.mealType ? { mealType: activity.mealType } : {}),
        ...(inclusion === "optional" && activity.price ? { price: activity.price } : {}),
      });
    });
  }
  return out;
}

const items = [
  {
    id: "hotel-airport-transfer",
    type: "transport",
    name: "Private airport transfer to hotel",
    defaultTime: "Afternoon",
    defaultTimeSlot: "noon_to_evening",
    description: "Meet-and-greet with luggage assistance.",
    imageUrl: img("photo-1436491865332-7a61a109cc05"),
    inclusion: "included",
  },
  {
    id: "activity-street-food",
    type: "activity",
    name: "Street-food walk with local guide",
    location: "Bangkok",
    defaultTime: "Evening",
    defaultTimeSlot: "evening",
    description: "Tasting tour through night markets and alley vendors.",
    imageUrl: img("photo-1504674900247-0877df9cc836"),
    inclusion: "included",
  },
  {
    id: "place-halong-bay",
    type: "place",
    name: "Halong Bay overnight cruise",
    location: "Quang Ninh, Vietnam",
    defaultTime: "Full day",
    defaultTimeSlot: "full_day",
    description: "Limestone karsts, kayak stops, seafood lunch on board.",
    imageUrl: img("photo-1528127269322-539801943592"),
    gallery: [img("photo-1559592413-7cec4ca0f6ed")],
    inclusion: "included",
  },
  {
    id: "hotel-boutique-ubud",
    type: "hotel",
    name: "Boutique jungle stay — Ubud",
    location: "Ubud, Bali",
    defaultTime: "Afternoon",
    defaultTimeSlot: "noon_to_evening",
    description: "Pool villa with rice-field views and daily breakfast.",
    stayTier: "4-Star Boutique — Ubud",
    upgradeTitle: "Upgrade to private plunge-pool suite",
    upgradePrice: 18500,
    imageUrl: img("photo-1571896349842-33c89424de2d"),
    gallery: [img("photo-1582719478250-c89cae4dc85b")],
    mealType: "breakfast",
    inclusion: "included",
  },
  {
    id: "restaurant-riverside",
    type: "restaurant",
    name: "Riverside dinner with live music",
    location: "Chao Phraya, Bangkok",
    defaultTime: "Evening",
    defaultTimeSlot: "evening",
    mealType: "dinner",
    imageUrl: img("photo-1414235077428-338989a2e8c0"),
    inclusion: "included",
  },
  {
    id: "th-hotel-amanpuri",
    type: "hotel",
    name: "Amanpuri Phuket",
    location: "Phuket, Thailand",
    defaultTime: "Afternoon",
    defaultTimeSlot: "noon",
    description: "Clifftop pavilions overlooking the Andaman Sea.",
    stayTier: "5-Star Luxury — Pansea Beach",
    upgradeTitle: "Upgrade to ocean pavilion with private pool",
    upgradePrice: 95000,
    imageUrl: img("photo-1566073771259-6a8506099945"),
    gallery: [img("photo-1618773928121-c32242e63f39")],
    mealType: "breakfast",
    inclusion: "included",
  },
  {
    id: "th-hotel-banyan-tree",
    type: "hotel",
    name: "Banyan Tree Phuket",
    location: "Laguna, Phuket",
    defaultTime: "Noon",
    defaultTimeSlot: "noon",
    stayTier: "5-Star Pool Villa",
    upgradeTitle: "Upgrade to beachfront pool villa",
    upgradePrice: 42000,
    imageUrl: img("photo-1520250497591-112f2f40a3f4"),
    mealType: "breakfast",
    inclusion: "included",
  },
  {
    id: "th-activity-phi-phi",
    type: "activity",
    name: "Phi Phi Islands speedboat day trip",
    location: "Phuket",
    defaultTime: "Morning to evening",
    defaultTimeSlot: "morning_to_evening",
    description: "Maya Bay, snorkeling, beach BBQ lunch.",
    imageUrl: img("photo-1552465011-b4e21bf6e79a"),
    inclusion: "included",
  },
  {
    id: "th-activity-thai-cooking",
    type: "activity",
    name: "Thai cooking class in organic farm",
    location: "Chiang Mai",
    defaultTime: "Morning",
    defaultTimeSlot: "morning",
    imageUrl: img("photo-1414235077428-338989a2e8c0"),
    inclusion: "included",
    mealType: "lunch",
  },
  {
    id: "th-activity-sunset-cruise",
    type: "activity",
    name: "Sunset catamaran cruise",
    location: "Phuket",
    defaultTime: "Evening",
    defaultTimeSlot: "evening",
    price: 8900,
    imageUrl: img("photo-1544551763-46a013bb70d5"),
    inclusion: "optional",
    mealType: "dinner",
  },
  {
    id: "th-place-grand-palace",
    type: "place",
    name: "Grand Palace & Wat Phra Kaew guided tour",
    location: "Bangkok",
    defaultTime: "Morning",
    defaultTimeSlot: "morning",
    imageUrl: img("photo-1552465011-b4e21bf6e79a"),
    inclusion: "included",
  },
  {
    id: "th-transport-bkk-phuket",
    type: "transport",
    name: "Domestic flight Bangkok → Phuket",
    location: "Thailand",
    defaultTime: "Morning to noon",
    defaultTimeSlot: "morning_to_noon",
    description: "Economy seats with 20 kg checked bag.",
    imageUrl: img("photo-1436491865332-7a61a109cc05"),
    inclusion: "included",
  },
  {
    id: "th-restaurant-rooftop-bkk",
    type: "restaurant",
    name: "Rooftop tasting menu — Bangkok skyline",
    location: "Bangkok",
    defaultTime: "Evening",
    defaultTimeSlot: "evening",
    mealType: "dinner",
    price: 14500,
    imageUrl: img("photo-1517248135467-4c7edcad34c4"),
    inclusion: "optional",
  },
  {
    id: "in-hotel-taj-lake",
    type: "hotel",
    name: "Taj Lake Palace Udaipur",
    location: "Udaipur, India",
    defaultTime: "Afternoon",
    defaultTimeSlot: "noon",
    stayTier: "Heritage Luxury — Lake Pichola",
    upgradeTitle: "Upgrade to grand royal suite",
    upgradePrice: 55000,
    imageUrl: img("photo-1564501049412-61c2a3083791"),
    mealType: "breakfast",
    inclusion: "included",
  },
  {
    id: "in-activity-amber-fort",
    type: "place",
    name: "Amber Fort & Jaipur old city walk",
    location: "Jaipur",
    defaultTime: "Morning to noon",
    defaultTimeSlot: "morning_to_noon",
    imageUrl: img("photo-1477587458883-47145ed94245"),
    inclusion: "included",
  },
  {
    id: "mv-hotel-overwater",
    type: "hotel",
    name: "Overwater villa — Maldives",
    location: "South Malé Atoll",
    defaultTime: "Afternoon",
    defaultTimeSlot: "noon",
    stayTier: "5-Star Overwater",
    upgradeTitle: "Upgrade to sunset-facing villa with pool",
    upgradePrice: 78000,
    imageUrl: img("photo-1514282401047-d79a71a590e8"),
    gallery: [img("photo-1573843981267-be1999ff37cd")],
    mealType: "breakfast",
    inclusion: "included",
  },
  {
    id: "mv-activity-snorkel",
    type: "activity",
    name: "House reef snorkeling & dolphin cruise",
    location: "Maldives",
    defaultTime: "Morning",
    defaultTimeSlot: "morning",
    imageUrl: img("photo-1544551763-46a013bb70d5"),
    inclusion: "included",
  },
  {
    id: "ae-hotel-burj-al-arab",
    type: "hotel",
    name: "Burj Al Arab stay",
    location: "Dubai, UAE",
    defaultTime: "Afternoon",
    defaultTimeSlot: "noon",
    stayTier: "Iconic 7-Star Suite",
    upgradeTitle: "Upgrade to panoramic suite",
    upgradePrice: 120000,
    imageUrl: img("photo-1512453979798-5ea266f8880c"),
    inclusion: "included",
    mealType: "breakfast",
  },
  {
    id: "ae-activity-desert-safari",
    type: "activity",
    name: "Desert safari with dune bashing",
    location: "Dubai",
    defaultTime: "Evening",
    defaultTimeSlot: "evening",
    price: 6500,
    imageUrl: img("photo-1512453979798-5ea266f8880c"),
    inclusion: "optional",
    mealType: "dinner",
  },
  {
    id: "jp-place-fushimi-inari",
    type: "place",
    name: "Fushimi Inari shrine & Kyoto tea ceremony",
    location: "Kyoto, Japan",
    defaultTime: "Morning",
    defaultTimeSlot: "morning",
    imageUrl: img("photo-1545569341-9f04052a5e31"),
    inclusion: "included",
  },
  {
    id: "jp-hotel-ryokan",
    type: "hotel",
    name: "Traditional ryokan with onsen",
    location: "Hakone, Japan",
    defaultTime: "Evening",
    defaultTimeSlot: "evening",
    stayTier: "4-Star Ryokan — Tatami & kaiseki",
    imageUrl: img("photo-1528164344725-47542608770c"),
    mealType: "dinner",
    inclusion: "included",
  },
  {
    id: "eu-transport-paris-arrival",
    type: "transport",
    name: "Private CDG/ORY transfer to Paris hotel",
    location: "Paris",
    defaultTime: "Morning to noon",
    defaultTimeSlot: "morning_to_noon",
    description: "Meet-and-greet arrivals with luggage assistance.",
    imageUrl: img("photo-1436491865332-7a61a109cc05"),
    inclusion: "included",
  },
  {
    id: "eu-hotel-paris-marais",
    type: "hotel",
    name: "Le Marais boutique stay",
    location: "Paris",
    defaultTime: "Noon",
    defaultTimeSlot: "noon",
    description: "4★ central room with daily breakfast.",
    stayTier: "4-Star Boutique — Le Marais",
    upgradeTitle: "Upgrade to Left Bank 5★ with Eiffel view",
    upgradePrice: 28500,
    imageUrl: img("photo-1566073771259-6a8506099945"),
    gallery: [img("photo-1582719478250-c89cae4dc85b")],
    mealType: "breakfast",
    inclusion: "included",
  },
  {
    id: "eu-place-eiffel",
    type: "place",
    name: "Eiffel Tower summit with host",
    location: "Paris",
    defaultTime: "Morning",
    defaultTimeSlot: "morning",
    imageUrl: img("photo-1511739001486-6bfe10ce785f"),
    inclusion: "included",
  },
  {
    id: "eu-activity-seine-cruise",
    type: "activity",
    name: "Seine dinner cruise with live music",
    location: "Paris",
    defaultTime: "Evening",
    defaultTimeSlot: "evening",
    price: 12500,
    imageUrl: img("photo-1508057198894-247b23fe5ade"),
    inclusion: "optional",
    mealType: "dinner",
  },
  {
    id: "eu-transport-thalys",
    type: "transport",
    name: "High-speed rail Paris → Amsterdam",
    location: "Gare du Nord — Amsterdam Centraal",
    defaultTime: "Morning to noon",
    defaultTimeSlot: "morning_to_noon",
    description: "Standard premier seats, 1 checked bag per person.",
    imageUrl: img("photo-1474487548417-781cb71495f3"),
    inclusion: "included",
  },
  {
    id: "eu-hotel-amsterdam-canal",
    type: "hotel",
    name: "Canal-ring hotel Amsterdam",
    location: "Amsterdam",
    defaultTime: "Noon",
    defaultTimeSlot: "noon",
    stayTier: "4-Star Canal View",
    upgradeTitle: "Upgrade to luxury suite on Herengracht",
    upgradePrice: 22000,
    imageUrl: img("photo-1564501049412-61c2a3083791"),
    mealType: "breakfast",
    inclusion: "included",
  },
  {
    id: "eu-activity-zaanse-schans",
    type: "activity",
    name: "Zaanse Schans windmills half-day",
    location: "North Holland",
    defaultTime: "Afternoon",
    defaultTimeSlot: "noon_to_evening",
    price: 11200,
    imageUrl: img("photo-1587330979470-3595ac045ab0"),
    inclusion: "optional",
  },
  {
    id: "eu-restaurant-bistro-paris",
    type: "restaurant",
    name: "Bistro lunch near Les Invalides",
    location: "Paris",
    defaultTime: "Noon",
    defaultTimeSlot: "noon",
    mealType: "lunch",
    imageUrl: img("photo-1414235077428-338989a2e8c0"),
    inclusion: "included",
  },
  {
    id: "sg-place-gardens-by-bay",
    type: "place",
    name: "Gardens by the Bay & Cloud Forest",
    location: "Singapore",
    defaultTime: "Afternoon",
    defaultTimeSlot: "noon_to_evening",
    imageUrl: img("photo-1525625293386-3fa99bf39fd4"),
    inclusion: "included",
  },
  {
    id: "sg-hotel-marina-bay",
    type: "hotel",
    name: "Marina Bay skyline hotel",
    location: "Singapore",
    defaultTime: "Noon",
    defaultTimeSlot: "noon",
    stayTier: "5-Star City View",
    imageUrl: img("photo-1566073771259-6a8506099945"),
    mealType: "breakfast",
    inclusion: "included",
  },
  {
    id: "np-place-everest-flight",
    type: "activity",
    name: "Everest scenic mountain flight",
    location: "Kathmandu, Nepal",
    defaultTime: "Morning",
    defaultTimeSlot: "morning",
    price: 22000,
    imageUrl: img("photo-1464822759023-fed622ff2c3b"),
    inclusion: "optional",
  },
];

const seedPath = join(dataDir, "destination-library-seed.json");
const seed = enrichDestinationSeed(JSON.parse(readFileSync(seedPath, "utf8")));
const destinationItems = itemsFromDestinationSeed(seed);

const baseItems = items.filter((item) => !SUPERSEDED_ITEM_IDS.has(item.id));
const mergedItems = [...baseItems, ...destinationItems];

const payload = { items: mergedItems };
const outPath = join(dataDir, "itinerary-library.json");
writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`);
console.log(
  `Wrote ${mergedItems.length} library items (${destinationItems.length} from destination seed) to ${outPath}`,
);

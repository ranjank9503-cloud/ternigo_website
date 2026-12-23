#!/usr/bin/env node
/**
 * Build property-profiles.json from destination-library-seed.json hotels.
 *
 *   cd backend
 *   node scripts/seed-property-profiles-from-library.mjs --destination=bali
 *   npm run seed:bali-properties
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const backendRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const seedPath = join(backendRoot, "data", "destination-library-seed.json");
const outPath = join(backendRoot, "data", "property-profiles.json");

function slugify(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseDestinationArg() {
  const arg = process.argv.find((item) => item.startsWith("--destination="));
  return (arg ? arg.slice("--destination=".length) : "bali").trim();
}

function categoryFromStayTier(stayTier) {
  const tier = String(stayTier ?? "");
  if (/4-star|4 star/i.test(tier)) return "4 star";
  if (/3-star|3 star/i.test(tier)) return "3 star";
  if (/boutique/i.test(tier)) return "Boutique";
  if (/luxury|tented|iconic/i.test(tier)) return "Luxury";
  return "5 star";
}

function vibesFromStayTier(stayTier) {
  const tier = String(stayTier ?? "").toLowerCase();
  const vibes = [];
  if (tier.includes("wellness")) vibes.push("Wellness");
  if (tier.includes("beach")) vibes.push("Beach");
  if (tier.includes("cliff")) vibes.push("Clifftop");
  if (tier.includes("river") || tier.includes("valley")) vibes.push("Nature");
  if (tier.includes("lifestyle")) vibes.push("City Break");
  if (vibes.length === 0) vibes.push("Romantic");
  return vibes;
}

function mapLocationFromPlace(location) {
  const place = String(location ?? "").toLowerCase();
  if (place.includes("uluwatu")) return { lat: -8.8291, lng: 115.085 };
  if (place.includes("seminyak")) return { lat: -8.6913, lng: 115.1682 };
  if (place.includes("jimbaran")) return { lat: -8.7901, lng: 115.1598 };
  if (place.includes("keliki")) return { lat: -8.4312, lng: 115.2794 };
  return { lat: -8.5069, lng: 115.2625 };
}

function mealPlansFromSeed(mealPlan) {
  const raw = String(mealPlan ?? "").trim().toLowerCase();
  if (raw === "breakfast") return ["Bed & Breakfast"];
  if (raw === "half_board") return ["Half Board"];
  if (raw === "all_inclusive") return ["All-Inclusive"];
  return raw ? [raw] : ["Bed & Breakfast"];
}

function tentativeBasePrice(upgradePrice) {
  const upgrade = Number(upgradePrice);
  if (Number.isFinite(upgrade) && upgrade > 0) {
    return Math.round(upgrade * 2.4);
  }
  return 32000;
}

function reviewScoreForIndex(index) {
  const scores = [9.1, 8.9, 9.0, 8.8, 8.7, 9.2, 8.9, 9.0, 8.8, 9.1];
  return scores[index % scores.length];
}

export function hotelSeedToPropertyProfile(destinationSlug, hotel, index) {
  const name = String(hotel.name ?? "").trim();
  const slug = `${destinationSlug}-${slugify(name)}`;
  const stayTier = String(hotel.stayTier ?? "").trim();
  const location = String(hotel.location ?? "").trim();
  const description = String(hotel.description ?? "").trim();
  const roomDetails = String(hotel.roomDetails ?? "").trim();
  const highlights = Array.isArray(hotel.highlights) ? hotel.highlights : [];
  const gallery = Array.isArray(hotel.gallery) ? hotel.gallery : [];
  const thumbnail = String(hotel.image ?? gallery[0] ?? "").trim();

  const amenities = roomDetails
    ? roomDetails
        .split(/[,;]/)
        .map((part) => part.trim())
        .filter(Boolean)
    : [];

  const addOns = [];
  const upgradeTitle = String(hotel.upgradeTitle ?? "").trim();
  const upgradePrice = Number(hotel.upgradePrice);
  if (upgradeTitle && Number.isFinite(upgradePrice) && upgradePrice > 0) {
    addOns.push({ item: upgradeTitle, price: Math.round(upgradePrice) });
  }

  const checkInLine = highlights.find((line) => /check-in/i.test(line));

  return {
    slug,
    destinationSlug,
    name,
    description: `<p>${description}</p>${roomDetails ? `<p>${roomDetails}</p>` : ""}`,
    category: categoryFromStayTier(stayTier),
    subCategory: stayTier ? [stayTier] : [],
    vibes: vibesFromStayTier(stayTier),
    thumbnailImage: thumbnail,
    heroImages: gallery.length ? gallery : thumbnail ? [thumbnail] : [],
    travellerStories: [],
    reviews: reviewScoreForIndex(index),
    roomTypes: [
      {
        name: String(hotel.roomType ?? "Deluxe Room").trim(),
        images: gallery.slice(0, 3),
        amenities,
        tentativePrice: tentativeBasePrice(hotel.upgradePrice),
        mealPlans: mealPlansFromSeed(hotel.mealPlan),
      },
    ],
    specialOffers: "",
    inclusions: highlights.filter((line) => !/representative stay/i.test(line)),
    addOns,
    mapLocation: mapLocationFromPlace(location),
    nearestAirport: "DPS - Ngurah Rai International",
    transferDetails: [{ type: "Private car from airport", duration: "60–90 mins" }],
    facilities: ["Swimming pool", "Spa", "Restaurant", "Wi‑Fi"],
    activities: [],
    attractionsNearby: location
      ? [{ name: location.replace(/, Bali$/, ""), distance: "On property / nearby" }]
      : [],
    bestTimeToVisit: ["April", "May", "June", "September", "October"],
    propertyPolicy: {
      ...(checkInLine ? { checkIn: checkInLine.replace(/^Check-in from\s*/i, "") } : { checkIn: "2:00 PM" }),
      checkOut: "12:00 PM",
      cancellation: "Subject to property policy at time of booking.",
    },
    houseRules: ["Respect local customs at temples and villages"],
    live: true,
  };
}

function loadExistingProperties() {
  try {
    const doc = JSON.parse(readFileSync(outPath, "utf8"));
    return Array.isArray(doc.properties) ? doc.properties : [];
  } catch {
    return [];
  }
}

function main() {
  const destinationSlug = parseDestinationArg();
  const seed = JSON.parse(readFileSync(seedPath, "utf8"));
  const block = (seed.destinations ?? []).find((item) => item.slug === destinationSlug);
  if (!block) {
    console.error(`No destination "${destinationSlug}" in ${seedPath}`);
    process.exit(1);
  }

  const hotels = block.hotels ?? [];
  const generated = hotels.map((hotel, index) =>
    hotelSeedToPropertyProfile(destinationSlug, hotel, index),
  );

  const existing = loadExistingProperties();
  const withoutDest = existing.filter((item) => item.destinationSlug !== destinationSlug);
  const merged = [...withoutDest, ...generated].sort((a, b) =>
    a.destinationSlug.localeCompare(b.destinationSlug) || a.name.localeCompare(b.name),
  );

  writeFileSync(outPath, `${JSON.stringify({ properties: merged }, null, 2)}\n`);
  console.log(`Wrote ${generated.length} properties for "${destinationSlug}" to ${outPath}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main();
}

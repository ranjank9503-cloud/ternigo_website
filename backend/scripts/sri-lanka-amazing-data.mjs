/** Amazing Sri Lanka 6N/7D — hotels & day plan from partner PDF (KAN / 2NW / 2BEN / 1CMB). */

import { AMAZING_SL_ACTIVITY_IMAGES } from "./sri-lanka-amazing-images.mjs";
import { SRI_LANKA_HOTEL_MEDIA } from "./sri-lanka-hotel-media.mjs";

const SL_IMG =
  "https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&q=80&w=1200";
const SL_BEACH =
  "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&q=80&w=1200";
const SL_TEMPLE =
  "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&q=80&w=1200";

function hotelProperty(slug, name, category, roomName, locationHint, tentativePrice) {
  const media = SRI_LANKA_HOTEL_MEDIA[slug] ?? {};
  const thumbnail = media.thumbnail ?? SL_IMG;
  const heroes = media.heroes?.length ? media.heroes : [SL_IMG, SL_BEACH, SL_TEMPLE];
  return {
    slug,
    destinationSlug: "sri-lanka",
    name,
    description: `<p><strong>${name}</strong> — partner stay on the Amazing Sri Lanka 6 nights / 7 days route (${locationHint}). Half board (HB) as per package tier.</p>`,
    category,
    subCategory: [`${category} — ${locationHint}`],
    vibes: ["Culture", "Nature"],
    thumbnailImage: thumbnail,
    heroImages: heroes,
    ...(media.virtualTourUrl ? { virtualTourUrl: media.virtualTourUrl } : {}),
    reviews: 8.6,
    roomTypes: [
      {
        name: roomName,
        images: heroes.slice(0, 3),
        amenities: ["Wi‑Fi", "Restaurant", "Air conditioning", "Daily housekeeping"],
        tentativePrice,
        mealPlans: ["Half Board"],
      },
    ],
    specialOffers: "",
    inclusions: [
      "Check-in / check-out 12:00 noon (as per package)",
      "Half board meals on HB plan (breakfast & dinner)",
      "Wi‑Fi and local taxes as per property policy",
    ],
    addOns: [],
    mapLocation: { lat: 7.8731, lng: 80.7718 },
    nearestAirport: "CMB — Bandaranaike International",
    transferDetails: [{ type: "Private A/C vehicle with chauffeur guide", duration: "As per day plan" }],
    facilities: ["Swimming pool", "Restaurant", "Wi‑Fi"],
    activities: [],
    attractionsNearby: [{ name: locationHint, distance: "On route" }],
    bestTimeToVisit: ["January", "February", "March", "April", "July", "August", "December"],
    propertyPolicy: {
      checkIn: "12:00 noon",
      checkOut: "12:00 noon",
      cancellation: "Subject to property and package policy at time of booking.",
    },
    houseRules: ["Respect local customs at temples and cultural sites"],
    live: true,
  };
}

/** All hotel names from PDF rate tables (3★ / 4★ / 4★ Premium / 5★). */
export const amazingSriLankaProperties = [
  hotelProperty(
    "earls-kandy-city-hotel",
    "Kandy City Hotel by Earl's",
    "3 star",
    "Superior Room",
    "Kandy",
    9800,
  ),
  hotelProperty(
    "oak-ray-summer-hill-breeze",
    "Oak Ray Summer Hill Breeze",
    "3 star",
    "Deluxe Room",
    "Nuwara Eliya",
    10200,
  ),
  hotelProperty(
    "club-waskaduwa-beach-resort",
    "Club Waskaduwa Beach Resort & Spa",
    "3 star",
    "Deluxe Room",
    "Bentota",
    11200,
  ),
  hotelProperty(
    "berjaya-hotel-colombo",
    "Berjaya Hotel Colombo",
    "3 star",
    "Deluxe Room",
    "Colombo",
    10500,
  ),
  hotelProperty("royal-kandyan", "Royal Kandyan", "4 star", "Deluxe Room", "Kandy", 12800),
  hotelProperty(
    "rippon-grand-hill",
    "Rippon Grand Hill",
    "4 star",
    "Deluxe Room",
    "Nuwara Eliya",
    13200,
  ),
  hotelProperty("club-bentota", "Club Bentota", "4 star", "Deluxe Room", "Bentota", 13800),
  hotelProperty("morven-colombo", "Morven Colombo", "4 star", "Deluxe Room", "Colombo", 12500),
  hotelProperty(
    "radisson-hotel-kandy",
    "Radisson Hotel Kandy",
    "4 star",
    "Deluxe Room",
    "Kandy",
    15800,
  ),
  hotelProperty(
    "araliya-red-nuwara-eliya",
    "Araliya Red",
    "4 star",
    "Deluxe Room",
    "Nuwara Eliya",
    16200,
  ),
  hotelProperty(
    "earls-regent-beruwala",
    "Earl's Regent Beruwala",
    "4 star",
    "Deluxe Room",
    "Bentota / Beruwala",
    16800,
  ),
  hotelProperty(
    "radisson-hotel-colombo",
    "Radisson Hotel Colombo",
    "4 star",
    "Superior Room",
    "Colombo",
    15500,
  ),
  hotelProperty(
    "the-grand-kandyan-hotel",
    "The Grand Kandyan Hotel",
    "5 star",
    "Standard Room",
    "Kandy",
    18500,
  ),
  hotelProperty(
    "araliya-green-city",
    "Araliya Green City",
    "5 star",
    "Superior Room",
    "Nuwara Eliya",
    19200,
  ),
  hotelProperty(
    "the-eden-beruwala",
    "The Eden Beruwala",
    "5 star",
    "Superior partial sea view",
    "Bentota / Beruwala",
    21000,
  ),
  hotelProperty(
    "the-kingsbury-colombo",
    "The Kingsbury Colombo",
    "5 star",
    "Superior Room",
    "Colombo",
    19800,
  ),
];

const VEHICLE =
  "Private A/C vehicle with English-speaking chauffeur guide · Fuel & local vehicle insurance";

function act(id, name, location, slot, description) {
  const imageUrl = AMAZING_SL_ACTIVITY_IMAGES[id];
  const timeBySlot = {
    morning: "Morning",
    noon: "Noon",
    evening: "Evening",
    full_day: "Full day",
    morning_to_noon: "Morning to noon",
    noon_to_evening: "Noon to evening",
    morning_to_evening: "Morning to evening",
  };
  return {
    id,
    type: "activity",
    name,
    location,
    defaultTime: timeBySlot[slot] ?? "Morning",
    defaultTimeSlot: slot,
    description,
    imageUrl,
    inclusion: "included",
    activityDetails: {
      destinationSlug: "sri-lanka",
      durationLabel:
        slot === "full_day" ? "Full day" : slot === "morning_to_noon" ? "Half day" : "2–3 hours",
      includes: VEHICLE,
    },
  };
}

/** One library row per sight / transfer block in the PDF day pages. */
export const amazingSriLankaLibraryItems = [
  act(
    "sri-lanka-amazing-act-airport-greet",
    "Airport meet & greet",
    "Bandaranaike International Airport (CMB)",
    "morning",
    "Meeting and greeting at the airport by your holiday representative.",
  ),
  act(
    "sri-lanka-amazing-act-transfer-kandy-via-pinnawala",
    "Transfer to Kandy via Pinnawala",
    "CMB → Kandy",
    "morning_to_noon",
    "Private transfer from the airport toward Kandy with en-route stop at Pinnawala.",
  ),
  act(
    "sri-lanka-amazing-act-pinnawala",
    "Pinnawala Elephant Orphanage",
    "Pinnawala, Sri Lanka",
    "noon",
    "Visit the 24-acre orphanage and breeding centre — among the largest captive elephant herds in the world. Entrance fees payable locally unless quoted.",
  ),
  act(
    "sri-lanka-amazing-act-cultural-dance",
    "Kandyan cultural dance performance",
    "Kandy, Sri Lanka",
    "evening",
    "Traditional dance, drumming, costumes, and fire-walking. Complimentary show ticket with gem gallery visit (per package inclusions).",
  ),
  act(
    "sri-lanka-amazing-act-temple-tooth",
    "Temple of the Tooth Relic (Sri Dalada Maligawa)",
    "Kandy, Sri Lanka",
    "morning",
    "Sri Lanka's most sacred Buddhist temple. Dress modestly (shoulders & knees covered). Entrance fee payable locally.",
  ),
  act(
    "sri-lanka-amazing-act-kandy-city",
    "Kandy city tour",
    "Kandy, Sri Lanka",
    "morning_to_noon",
    "Lake drive, gem museum, silk & batik shop, and Kandy viewpoint.",
  ),
  act(
    "sri-lanka-amazing-act-transfer-nuwara-eliya",
    "Transfer Kandy to Nuwara Eliya",
    "Kandy → Nuwara Eliya",
    "noon",
    "Scenic hill-country drive to Nuwara Eliya.",
  ),
  act(
    "sri-lanka-amazing-act-ramboda-falls",
    "Ramboda Falls",
    "Ramboda Pass, Sri Lanka",
    "noon_to_evening",
    "109 m waterfall on the A5 at Ramboda Pass — photo stop en route to the tea country.",
  ),
  act(
    "sri-lanka-amazing-act-tea-factory",
    "Tea factory visit & tasting",
    "Central Highlands, Sri Lanka",
    "noon_to_evening",
    "Ceylon tea production tour with complimentary tasting experience (per package inclusions).",
  ),
  act(
    "sri-lanka-amazing-act-gregory-lake",
    "Gregory Lake",
    "Nuwara Eliya, Sri Lanka",
    "evening",
    "Lake park walk, optional boat rides and leisure time at Nuwara Eliya's landmark lake.",
  ),
  act(
    "sri-lanka-amazing-act-transfer-ella",
    "Transfer to Ella (scenic hill country)",
    "Nuwara Eliya → Ella",
    "morning",
    "Day excursion drive through tea plantations toward Ella.",
  ),
  act(
    "sri-lanka-amazing-act-nine-arch",
    "Nine Arch Bridge",
    "Ella, Sri Lanka",
    "morning_to_noon",
    "Iconic colonial-era railway bridge — photography and optional train viewing.",
  ),
  act(
    "sri-lanka-amazing-act-little-adams-peak",
    "Little Adam's Peak",
    "Ella, Sri Lanka",
    "morning_to_noon",
    "Short scenic hike to a panoramic viewpoint over valleys and tea estates.",
  ),
  act(
    "sri-lanka-amazing-act-ravana-zipline",
    "Ravana zip line",
    "Ella, Sri Lanka",
    "noon",
    "Zip line over Ella’s hill country with valley views (activity fee may apply locally).",
  ),
  act(
    "sri-lanka-amazing-act-ravana-falls",
    "Ravana Falls",
    "Near Ella, Sri Lanka",
    "noon_to_evening",
    "Spectacular waterfall linked to the Ramayana legend.",
  ),
  act(
    "sri-lanka-amazing-act-return-nuwara-eliya",
    "Return to Nuwara Eliya",
    "Ella → Nuwara Eliya",
    "evening",
    "Drive back to your Nuwara Eliya hotel after the Ella excursion.",
  ),
  act(
    "sri-lanka-amazing-act-hakgala",
    "Hakgala Botanical Gardens",
    "Nuwara Eliya, Sri Lanka",
    "morning",
    "Second-largest botanical garden in Sri Lanka — cool climate, exotic plants, Ramayana legend.",
  ),
  act(
    "sri-lanka-amazing-act-transfer-bentota",
    "Transfer to Bentota (coastal route)",
    "Nuwara Eliya → Bentota",
    "morning_to_noon",
    "Descent from the hills to Sri Lanka's south-west coast.",
  ),
  act(
    "sri-lanka-amazing-act-spice-garden",
    "Spice garden visit",
    "En route to Bentota, Sri Lanka",
    "noon_to_evening",
    "Cinnamon, cardamom, pepper and medicinal plants — complimentary head massage (per package).",
  ),
  act(
    "sri-lanka-amazing-act-bentota-leisure",
    "Leisure at Bentota beach",
    "Bentota, Sri Lanka",
    "evening",
    "Unwind on the coast after your transfer (per tour highlights).",
  ),
  act(
    "sri-lanka-amazing-act-water-sports",
    "Bentota water sports",
    "Bentota, Sri Lanka",
    "morning_to_noon",
    "Jet ski, banana boat, kayaking, windsurfing and river experiences — fees for activities may apply locally.",
  ),
  act(
    "sri-lanka-amazing-act-turtle-hatchery",
    "Kosgoda sea turtle hatchery (KSTCP)",
    "Kosgoda, Sri Lanka",
    "morning_to_noon",
    "Sea turtle conservation project — life cycle and release programmes. Entrance payable locally.",
  ),
  act(
    "sri-lanka-amazing-act-madu-river",
    "Madu Ganga river safari",
    "Balapitiya, Sri Lanka",
    "noon",
    "Mangrove islands and village life on the Madu River. Boat safari entrance payable locally.",
  ),
  act(
    "sri-lanka-amazing-act-galle-fort",
    "Galle Fort",
    "Galle, Sri Lanka",
    "noon_to_evening",
    "UNESCO-listed Dutch fort and ramparts — heritage walk with your chauffeur guide.",
  ),
  act(
    "sri-lanka-amazing-act-transfer-colombo",
    "Transfer Bentota to Colombo",
    "Bentota → Colombo",
    "morning",
    "Coastal highway transfer to the capital.",
  ),
  act(
    "sri-lanka-amazing-act-colombo-city",
    "Colombo city tour & shopping",
    "Colombo, Sri Lanka",
    "morning_to_noon",
    "National Museum area, Galle Face Green, commercial districts and shopping stops.",
  ),
  act(
    "sri-lanka-amazing-act-gangaramaya",
    "Gangaramaya Temple",
    "Colombo, Sri Lanka",
    "noon_to_evening",
    "Blend of Sri Lankan, Thai, Indian and Chinese architecture near Beira Lake.",
  ),
  act(
    "sri-lanka-amazing-act-departure-free-time",
    "Free time · final shopping",
    "Colombo, Sri Lanka",
    "morning",
    "Flexible time at the hotel or last-minute shopping before checkout (per departure day plan).",
  ),
  act(
    "sri-lanka-amazing-act-departure",
    "Airport departure transfer",
    "Colombo → CMB",
    "morning_to_noon",
    "Checkout and private transfer to Bandaranaike International Airport for your onward flight.",
  ),
];

const LIB_BY_ID = Object.fromEntries(amazingSriLankaLibraryItems.map((i) => [i.id, i]));

/** Default package hotels = PDF “4 Stars Premium Hotel” row. */
const DEFAULT_HOTELS = {
  kandy: "radisson-hotel-kandy",
  nuwaraEliya: "araliya-red-nuwara-eliya",
  bentota: "earls-regent-beruwala",
  colombo: "radisson-hotel-colombo",
};

export const amazingSriLankaHotelTiers = {
  "3-star": {
    kandy: "earls-kandy-city-hotel",
    nuwaraEliya: "oak-ray-summer-hill-breeze",
    bentota: "club-waskaduwa-beach-resort",
    colombo: "berjaya-hotel-colombo",
    rooms: { kandy: "Superior Room", nuwaraEliya: "Deluxe Room", bentota: "Deluxe Room", colombo: "Deluxe Room" },
  },
  "4-star": {
    kandy: "royal-kandyan",
    nuwaraEliya: "rippon-grand-hill",
    bentota: "club-bentota",
    colombo: "morven-colombo",
    rooms: { kandy: "Deluxe Room", nuwaraEliya: "Deluxe Room", bentota: "Deluxe Room", colombo: "Deluxe Room" },
  },
  "4-star-premium": {
    kandy: "radisson-hotel-kandy",
    nuwaraEliya: "araliya-red-nuwara-eliya",
    bentota: "earls-regent-beruwala",
    colombo: "radisson-hotel-colombo",
    rooms: {
      kandy: "Deluxe Room",
      nuwaraEliya: "Deluxe Room",
      bentota: "Deluxe Room",
      colombo: "Superior Room",
    },
  },
  "5-star": {
    kandy: "the-grand-kandyan-hotel",
    nuwaraEliya: "araliya-green-city",
    bentota: "the-eden-beruwala",
    colombo: "the-kingsbury-colombo",
    rooms: {
      kandy: "Standard Room",
      nuwaraEliya: "Superior Room",
      bentota: "Superior partial sea view",
      colombo: "Superior Room",
    },
  },
};

function hotelActivity(propertySlug, roomTypeName, title) {
  const prop = amazingSriLankaProperties.find((p) => p.slug === propertySlug);
  const media = SRI_LANKA_HOTEL_MEDIA[propertySlug] ?? {};
  const thumb = prop?.thumbnailImage || media.thumbnail || SL_IMG;
  const gallery = prop?.heroImages?.length ? prop.heroImages : media.heroes;
  return {
    time: "Evening",
    timeSlot: "evening",
    title: title || prop?.name || "Hotel stay",
    description: `${roomTypeName} · Half board (HB). Check-in / check-out 12:00 noon.`,
    image: thumb,
    ...(gallery?.length ? { gallery } : {}),
    ...(prop?.virtualTourUrl ? { virtualTourUrl: prop.virtualTourUrl } : {}),
    inclusion: "included",
    itemType: "hotel",
    propertySlug,
    roomTypeName,
    mealPlan: "Half Board",
    mealType: "dinner",
    stayTier: prop?.category ?? "4 star",
  };
}

function fromLib(id, overrides = {}) {
  const item = LIB_BY_ID[id];
  if (!item) throw new Error(`Missing library id: ${id}`);
  const itemType =
    overrides.itemType ??
    (id.includes("transfer") || id.includes("airport-greet") || id.includes("return-")
      ? "transport"
      : "activity");
  return {
    time: item.defaultTime,
    timeSlot: item.defaultTimeSlot,
    title: item.name,
    description: item.description,
    image: item.imageUrl,
    inclusion: "included",
    itemType,
    ...overrides,
  };
}

const tier = amazingSriLankaHotelTiers["4-star-premium"];

export const amazingSriLankaTemplate = {
  tripIncludes:
    "Arrival assistance at Colombo Airport · 6 nights in quoted hotel tier (or similar) on twin/triple sharing · Half board (breakfast & dinner on HB plan) · Private air-conditioned vehicle with English-speaking chauffeur guide · Fuel & local vehicle insurance · Complimentary gem gallery visit · Cultural show at Kandy (with gem museum visit) · Tea factory visit with tasting · Head massage at spice garden · Two 500ml water bottles per person per day · All applicable Sri Lankan government taxes. Entrance fees, tuk-tuk charges, camera/video permits, meals outside plan, and personal expenses are excluded unless stated.",
  segments: [
    { id: "sl-kandy", locationName: "Kandy", nights: 1 },
    { id: "sl-nuwara-eliya", locationName: "Nuwara Eliya", nights: 2 },
    { id: "sl-bentota", locationName: "Bentota", nights: 2 },
    { id: "sl-colombo", locationName: "Colombo", nights: 1 },
  ],
  route: [
    {
      label: "Kandy",
      transportToNext: "car",
      transportLabel: "Scenic drive to Nuwara Eliya (tea country)",
    },
    {
      label: "Nuwara Eliya",
      transportToNext: "car",
      transportLabel: "Hill descent to Bentota coast",
    },
    {
      label: "Bentota",
      transportToNext: "car",
      transportLabel: "Coastal transfer to Colombo",
    },
    { label: "Colombo" },
  ],
  days: [
    {
      title: "Day 01 — Airport – Kandy",
      summary: "Welcome, Pinnawala, and Kandyan culture.",
      segmentId: "sl-kandy",
      image: AMAZING_SL_ACTIVITY_IMAGES["sri-lanka-amazing-act-pinnawala"],
      activities: [
        fromLib("sri-lanka-amazing-act-airport-greet", { itemType: "transport" }),
        fromLib("sri-lanka-amazing-act-transfer-kandy-via-pinnawala"),
        fromLib("sri-lanka-amazing-act-pinnawala"),
        fromLib("sri-lanka-amazing-act-cultural-dance"),
        hotelActivity(tier.kandy, tier.rooms.kandy),
      ],
    },
    {
      title: "Day 02 — Kandy – Nuwara Eliya",
      summary: "Temple, city tour, Ramboda, tea factory, Gregory Lake.",
      segmentId: "sl-nuwara-eliya",
      activities: [
        fromLib("sri-lanka-amazing-act-temple-tooth"),
        fromLib("sri-lanka-amazing-act-kandy-city"),
        fromLib("sri-lanka-amazing-act-transfer-nuwara-eliya"),
        fromLib("sri-lanka-amazing-act-ramboda-falls"),
        fromLib("sri-lanka-amazing-act-tea-factory"),
        fromLib("sri-lanka-amazing-act-gregory-lake"),
        hotelActivity(tier.nuwaraEliya, tier.rooms.nuwaraEliya),
      ],
    },
    {
      title: "Day 03 — Ella excursion",
      summary: "Nine Arch Bridge, Little Adam's Peak, Ravana zip line & falls.",
      segmentId: "sl-nuwara-eliya",
      activities: [
        fromLib("sri-lanka-amazing-act-transfer-ella"),
        fromLib("sri-lanka-amazing-act-nine-arch"),
        fromLib("sri-lanka-amazing-act-little-adams-peak"),
        fromLib("sri-lanka-amazing-act-ravana-zipline"),
        fromLib("sri-lanka-amazing-act-ravana-falls"),
        fromLib("sri-lanka-amazing-act-return-nuwara-eliya"),
        hotelActivity(tier.nuwaraEliya, tier.rooms.nuwaraEliya, "Araliya Red — night 2"),
      ],
    },
    {
      title: "Day 04 — Nuwara Eliya to Bentota",
      summary: "Hakgala gardens, spice garden, coastal arrival.",
      segmentId: "sl-bentota",
      activities: [
        fromLib("sri-lanka-amazing-act-hakgala"),
        fromLib("sri-lanka-amazing-act-transfer-bentota"),
        fromLib("sri-lanka-amazing-act-spice-garden"),
        fromLib("sri-lanka-amazing-act-bentota-leisure"),
        hotelActivity(tier.bentota, tier.rooms.bentota),
      ],
    },
    {
      title: "Day 05 — Bentota · Galle excursion",
      summary: "Water sports, turtles, Madu River, Galle Fort.",
      segmentId: "sl-bentota",
      activities: [
        fromLib("sri-lanka-amazing-act-water-sports"),
        fromLib("sri-lanka-amazing-act-turtle-hatchery"),
        fromLib("sri-lanka-amazing-act-madu-river"),
        fromLib("sri-lanka-amazing-act-galle-fort"),
        hotelActivity(tier.bentota, tier.rooms.bentota, "Earl's Regent Beruwala — night 2"),
      ],
    },
    {
      title: "Day 06 — Bentota – Colombo",
      summary: "Gangaramaya Temple and Colombo city tour.",
      segmentId: "sl-colombo",
      activities: [
        fromLib("sri-lanka-amazing-act-transfer-colombo"),
        fromLib("sri-lanka-amazing-act-colombo-city"),
        fromLib("sri-lanka-amazing-act-gangaramaya"),
        hotelActivity(tier.colombo, tier.rooms.colombo),
      ],
    },
    {
      title: "Day 07 — Departure",
      summary: "Free time and airport transfer.",
      segmentId: "sl-colombo",
      activities: [
        fromLib("sri-lanka-amazing-act-departure-free-time", { leisure: true }),
        fromLib("sri-lanka-amazing-act-departure"),
      ],
    },
  ],
};

export const amazingSriLankaCatalogPlace = {
  slug: "sri-lanka",
  destinationSlug: "sri-lanka",
  inquiryName: "Sri Lanka",
  featured: false,
  live: false,
  title: "Amazing Sri Lanka",
  region: "Kandy · Nuwara Eliya · Ella · Bentota · Galle · Colombo",
  highlights: "PDF day plan · 16 tiered hotels · Pinnawala to Galle Fort",
  duration: "6 Nights / 7 Days",
  image: SL_IMG,
  alt: "Sri Lanka tea country and coast",
  description:
    "Culture, tea country, mountains, and beaches — day-by-day plan matches the Amazing Sri Lanka PDF. All PDF hotel tiers (3★–5★) are in Hotels; default package uses 4★ Premium (Radisson Kandy, Araliya Red, Earl's Regent, Radisson Colombo).",
  packagePrice: 89999,
  themes: ["Family Vacation", "Experience Seeker"],
};

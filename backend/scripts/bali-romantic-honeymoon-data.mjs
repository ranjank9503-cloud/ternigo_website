/**
 * Bali Romantic Honeymoon — day-by-day matches DMC PDF (Version 2 hotels).
 * Route: Ubud 3N → Gili 2N → Kuta 5N · Nusa Penida is a full-day trip from Kuta (no overnight).
 */

import { BALI_HONEYMOON_HOTEL_MEDIA } from "./bali-honeymoon-hotel-media.mjs";

export const SLUG = "bali-romantic-honeymoon";

const BALI_IMG =
  "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&q=80&w=1200";

const FREDDIES_ROOM = "One Bedroom Private Pool Villa";
const OMBAK_ROOM = "Deluxe Terrace Room";
const LEGIAN_ROOM = "Superior Room (without extra bed)";

/** Must match frontend MEAL_PLAN_OPTIONS (Stays + itinerary meal-plan chips). */
const DEFAULT_MEAL_PLAN = "Bed & Breakfast";

function hotelProperty(slug, name, category, roomName, locationHint, mealPlans, notes, tentativePrice) {
  const media = BALI_HONEYMOON_HOTEL_MEDIA[slug] ?? {};
  const thumbnail = media.thumbnail ?? BALI_IMG;
  const heroes = media.heroes?.length ? media.heroes : [BALI_IMG];
  const meals = mealPlans?.length ? mealPlans : [DEFAULT_MEAL_PLAN];
  return {
    slug,
    destinationSlug: "bali",
    name,
    description: `<p><strong>${name}</strong> — PDF Romantic Honeymoon package (${locationHint}). ${notes}</p>`,
    category,
    subCategory: [`${category} — ${locationHint}`],
    vibes: ["Romance", "Nature"],
    thumbnailImage: thumbnail,
    heroImages: heroes,
    reviews: 8.7,
    roomTypes: [
      {
        name: roomName,
        images: heroes.slice(0, 3),
        amenities: ["Wi‑Fi", "Air conditioning", "Daily housekeeping", "Pool / beach access (as per property)"],
        tentativePrice,
        mealPlans: meals,
      },
    ],
    specialOffers:
      "Honeymoon benefits subject to hotel confirmation (floating breakfast, flower/cake touches per PDF).",
    inclusions: [
      "Daily breakfast as per PDF meal plan",
      "Check-in / check-out per property policy",
      "Wi‑Fi and taxes as per property policy",
    ],
    addOns: [],
    mapLocation: { lat: -8.4095, lng: 115.1889 },
    nearestAirport: "DPS — Ngurah Rai International",
    transferDetails: [{ type: "Private AC transfers per day plan", duration: "As scheduled" }],
    facilities: ["Swimming pool", "Restaurant", "Wi‑Fi"],
    activities: [],
    attractionsNearby: [{ name: locationHint, distance: "On route" }],
    bestTimeToVisit: ["April", "May", "June", "July", "August", "September", "October", "December"],
    propertyPolicy: {
      checkIn: "14:00",
      checkOut: "12:00",
      cancellation: "Subject to DMC / property policy at time of booking.",
    },
    houseRules: ["Respect temple dress codes on excursion days"],
    live: true,
  };
}

/** PDF Version 2 route hotels + Version 1 alternates in Stays. */
export const baliRomanticHoneymoonProperties = [
  hotelProperty(
    "freddies-villas-ubud",
    "Freddie's Villas Ubud",
    "4 star",
    FREDDIES_ROOM,
    "Ubud (3 nights)",
    [DEFAULT_MEAL_PLAN],
    "PDF V2 UBUD. Welcome drink, floating breakfast for 2, shuttle to Ubud Central per PDF.",
    14200,
  ),
  hotelProperty(
    "hotel-ombak-sunset-gili",
    "Hotel Ombak Sunset",
    "4 star",
    OMBAK_ROOM,
    "Gili Trawangan (2 nights)",
    [DEFAULT_MEAL_PLAN],
    "PDF V2 Gili. Honeymoon flower arrangement and cake subject to hotel confirmation.",
    16800,
  ),
  hotelProperty(
    "the-one-legian-bali",
    "The One Legian Bali",
    "4 star",
    LEGIAN_ROOM,
    "Kuta / Legian (5 nights)",
    [DEFAULT_MEAL_PLAN],
    "PDF V2 KUTA. Daily breakfast incl. Indian items. NYE compulsory gala ~USD 18/adult extra.",
    12800,
  ),
  hotelProperty(
    "bumi-linggah-villas",
    "Bumi Linggah Villas",
    "4 star",
    "One Bedroom Private Pool Villa",
    "Ubud — PDF Version 1",
    [DEFAULT_MEAL_PLAN],
    "PDF Version 1 UBUD alternative.",
    17500,
  ),
  hotelProperty(
    "aston-sunset-beach-resort-gili",
    "Aston Sunset Beach Resort Gili",
    "4 star",
    "Deluxe Garden View Room",
    "Gili Trawangan — PDF Version 1",
    [DEFAULT_MEAL_PLAN],
    "PDF Version 1 Gili alternative.",
    16200,
  ),
  hotelProperty(
    "bliss-surfer-kuta",
    "Bliss Surfer Kuta",
    "3 star",
    "Deluxe Room with Balcony",
    "Kuta — PDF Version 1",
    [DEFAULT_MEAL_PLAN],
    "PDF Version 1 Kuta alternative.",
    11800,
  ),
];

/** Merged on seed — does not overwrite prod live / packagePrice / packagePriceBasis. */
export const baliRomanticHoneymoonCatalogPlace = {
  slug: SLUG,
  destinationSlug: "bali",
  inquiryName: "Bali Romantic Honeymoon",
  featured: false,
  title: "Bali Romantic Honeymoon Escape",
  region: "Ubud · Gili Trawangan · Kuta",
  highlights:
    "PDF Version 2 · Freddie's Villas · Ombak Sunset · The One Legian · day-trip Nusa Penida",
  duration: "11 Days",
  image: BALI_IMG,
  alt: "Bali honeymoon",
  description:
    "Matches partner PDF: 10 nights / 11 days, Version 2 hotels, Ubud–Gili–Kuta routing, full-day Nusa Penida from Kuta.",
  packagePriceSource: "manual",
  priceCurrency: "INR",
  themes: ["Couple / Honeymoon"],
};

const HOTEL = (slug, title, room, extra = "") => ({
  time: "Evening",
  timeSlot: "evening",
  title,
  description: [room, "Daily breakfast.", extra].filter(Boolean).join(" "),
  inclusion: "included",
  itemType: "hotel",
  propertySlug: slug,
  roomTypeName: room,
  mealPlan: DEFAULT_MEAL_PLAN,
  mealType: "breakfast",
  image: BALI_HONEYMOON_HOTEL_MEDIA[slug]?.thumbnail ?? BALI_IMG,
});

export const baliRomanticHoneymoonTemplate = {
  tripIncludes:
    "Traditional flower garland welcome at airport · 10 nights hotel (Ubud 3N Freddie's, Gili 2N Ombak Sunset, Kuta 5N The One Legian) · Daily breakfast from Day 2 · Meals stated on itinerary (Day 2 & 3 activity lunches, Day 8 Penida fixed-menu lunch) · Private AC airport & inter-hotel transfers · Padang Bai ↔ Gili speedboat (Golden Queen Baruna Amertha per PDF) · Sightseeing & activities listed day-by-day · Tanjung Benoa water sports (banana · jet ski · parasailing) · Uluwatu & Kecak · full-day Nusa Penida west coast · Ulun Danu Beratan & Tanah Lot · Denpasar city highlights · Entrance fees for specified sightseeing (per PDF) · One 600 ml water/adult/day on Bali mainland tours · Basic English-speaking driver",
  tripExcludes:
    "International airfare · Visa on arrival · Bali tourism levy · TCS · Personal expenses & optional activities · Gili harbour taxes (IDR 10k Padang Bai / IDR 20k Gili per PDF) · Nusa Penida retribution & beach levies unless prepaid · NYE compulsory gala at The One Legian (~USD 18/adult, USD 15/child 4–11) · Optional Jimbaran Indian candlelight dinner (on request at booking) · Optional professional guide USD 180 · Late-night / extra waiting charges · Version 1 alternate hotels unless upgraded",
  segments: [
    { id: "bh-ubud", locationName: "Ubud", nights: 3 },
    { id: "bh-gili", locationName: "Gili Trawangan", nights: 2 },
    { id: "bh-kuta", locationName: "Kuta / Legian", nights: 5 },
  ],
  route: [
    {
      label: "Ubud",
      transportToNext: "car",
      transportLabel: "Padang Bai · Golden Queen speedboat to Gili Trawangan",
    },
    {
      label: "Gili Trawangan",
      transportToNext: "ferry",
      transportLabel: "Return speedboat to Padang Bai · private transfer to Kuta",
    },
    { label: "Kuta / Legian" },
  ],
  days: [
    {
      title: "Day 01 — Welcome to Bali",
      summary: "Flower garland welcome · private transfer · Freddie's Villas Ubud.",
      segmentId: "bh-ubud",
      image: BALI_IMG,
      activities: [
        {
          time: "Afternoon",
          timeSlot: "afternoon",
          title: "Ngurah Rai International Airport welcome",
          description:
            "Traditional Balinese flower garland welcome · private air-conditioned transfer to Ubud · hotel check-in · relax on first evening together. Arrival transfers per PDF: 7:00 AM–7:30 PM window; driver ~45–60 min after landing (max wait 2 hours).",
          inclusion: "included",
          itemType: "transport",
        },
        HOTEL(
          "freddies-villas-ubud",
          "Freddie's Villas Ubud",
          FREDDIES_ROOM,
          "Floating breakfast for two per PDF when hotel is informed in advance.",
        ),
      ],
    },
    {
      title: "Day 02 — Bali natural wonders & romantic jungle swing",
      summary: "Kintamani · plantations · terraces · waterfall · swings · lunch included.",
      segmentId: "bh-ubud",
      activities: [
        {
          time: "Full day",
          timeSlot: "full_day",
          title: "Kintamani · coffee & spice · Tegalalang · Tegenungan · jungle swings",
          description:
            "Kintamani Viewpoint (Mount Batur) · Coffee & Spice Plantation · Tegalalang Rice Terrace · Tegenungan Waterfall · Bali Jungle Swing (3 adult swings, couple swing, nests & scenic platforms per PDF). Pickup ~8:30–9:00 AM · up to ~10 hours.",
          inclusion: "included",
          itemType: "activity",
          mealType: "lunch",
        },
        {
          time: "Afternoon",
          timeSlot: "afternoon",
          title: "Included lunch on tour",
          description: "Local Indonesian lunch, coffee, tea and drinking water per PDF.",
          inclusion: "included",
          itemType: "restaurant",
          mealType: "lunch",
        },
        HOTEL("freddies-villas-ubud", "Freddie's Villas Ubud (night 2)", FREDDIES_ROOM),
      ],
    },
    {
      title: "Day 03 — Little adventure together",
      summary: "Double-sharing ATV · activity lunch.",
      segmentId: "bh-ubud",
      activities: [
        {
          time: "Morning",
          timeSlot: "morning",
          title: "Bali ATV / quad adventure (double-sharing)",
          description:
            "Winding tracks, rice fields, jungle, mud & water trails, cave route. Pickup ~9:00–10:00 AM · ~90 min activity (~60–70 min riding) · small local lunch included. Age/weight limits per PDF.",
          inclusion: "included",
          itemType: "activity",
          mealType: "lunch",
        },
        HOTEL("freddies-villas-ubud", "Freddie's Villas Ubud (night 3)", FREDDIES_ROOM),
      ],
    },
    {
      title: "Day 04 — Ubud to Gili Trawangan",
      summary: "Padang Bai · Golden Queen speedboat.",
      segmentId: "bh-gili",
      activities: [
        {
          time: "Morning to noon",
          timeSlot: "morning_to_noon",
          title: "Checkout · Padang Bai · speedboat to Gili",
          description:
            "Pickup Ubud ~6:30–7:00 AM · road ~90–120 min · harbour check-in ~8:30–9:00 AM · departure ~9:15–9:30 AM · arrival Gili ~11:00–11:15 AM (Golden Queen Baruna Amertha). Gili harbour-to-hotel transfer not included per PDF.",
          inclusion: "included",
          itemType: "transport",
        },
        HOTEL(
          "hotel-ombak-sunset-gili",
          "Hotel Ombak Sunset",
          OMBAK_ROOM,
          "Honeymoon flower arrangement & cake subject to confirmation.",
        ),
      ],
    },
    {
      title: "Day 05 — Gili Trawangan · a day just for two",
      summary: "Leisure at your pace.",
      segmentId: "bh-gili",
      activities: [
        {
          time: "Full day",
          timeSlot: "full_day",
          title: "Gili Trawangan leisure",
          description:
            "Beach walk · relax by the sea · optional water activities at additional cost · cafés & sunset atmosphere. No vehicle transfers or lunch/dinner arranged per PDF.",
          leisure: true,
          inclusion: "included",
        },
        HOTEL("hotel-ombak-sunset-gili", "Hotel Ombak Sunset (night 2)", OMBAK_ROOM),
      ],
    },
    {
      title: "Day 06 — Gili to Kuta",
      summary: "Return boat · The One Legian check-in.",
      segmentId: "bh-kuta",
      activities: [
        {
          time: "Morning to noon",
          timeSlot: "morning_to_noon",
          title: "Checkout · Gili Harbour · speedboat to Bali · Kuta transfer",
          description:
            "Harbour check-in ~10:20 AM · departure ~11:20 AM · Padang Bai ~1:45 PM · private transfer to Kuta hotel (Golden Queen Baruna Amertha). Hotel-to-Gili harbour transfer not included per PDF.",
          inclusion: "included",
          itemType: "transport",
        },
        HOTEL(
          "the-one-legian-bali",
          "The One Legian Bali",
          LEGIAN_ROOM,
          "Indian breakfast items · swan towel honeymoon setup per PDF.",
        ),
      ],
    },
    {
      title: "Day 07 — Ocean adventures · Uluwatu romance",
      summary: "Tanjung Benoa water sports · Uluwatu · Karang Boma · Kecak.",
      segmentId: "bh-kuta",
      activities: [
        {
          time: "Morning",
          timeSlot: "morning",
          title: "Tanjung Benoa water sports",
          description:
            "Banana boat (1 round) · jet ski (1 round) · parasailing (1 minute flying). Pickup ~10:00–11:00 AM · min 2 participants · ages 9+ for water sports per PDF.",
          inclusion: "included",
          itemType: "activity",
        },
        {
          time: "Afternoon",
          timeSlot: "afternoon",
          title: "Uluwatu temple · Karang Boma Cliff · Kecak fire dance",
          description:
            "Cliff temple over the Indian Ocean · ocean views from Karang Boma · traditional Kecak ~6:00 PM. Max tour ~9 hours · departure Uluwatu ~5:00 PM per PDF.",
          inclusion: "included",
          itemType: "activity",
        },
        HOTEL("the-one-legian-bali", "The One Legian Bali (night 2)", LEGIAN_ROOM),
      ],
    },
    {
      title: "Day 08 — Nusa Penida full-day excursion",
      summary: "West coast icons · fixed lunch · return to Kuta.",
      segmentId: "bh-kuta",
      activities: [
        {
          time: "Full day",
          timeSlot: "full_day",
          title: "West Nusa Penida tour from Kuta",
          description:
            "Pickup ~5:45–6:45 AM (tentative ~6:15 AM) · shared speedboat ~8:00 AM · Kelingking Beach · Angel's Billabong · Broken Beach · Bubu Beach · fixed-menu lunch · harbour return ~2:00–2:30 PM · tentative return boat ~4:30 PM · private transfer to Kuta hotel. Retribution & beach levies per PDF if payable locally.",
          inclusion: "included",
          itemType: "activity",
          mealType: "lunch",
        },
        HOTEL("the-one-legian-bali", "The One Legian Bali (night 3)", LEGIAN_ROOM),
      ],
    },
    {
      title: "Day 09 — Lakeside & sea temples · New Year's Eve",
      summary: "Ulun Danu Beratan · Tanah Lot · optional NYE gala.",
      segmentId: "bh-kuta",
      activities: [
        {
          time: "Full day",
          timeSlot: "full_day",
          title: "Ulun Danu Beratan · Tanah Lot sunset",
          description:
            "Lakeside temple in the mountains (optional lake boating extra) · iconic sea temple at sunset. Pickup ~9:30–10:00 AM · up to ~9 hours · return to hotel for NYE plans.",
          inclusion: "included",
          itemType: "activity",
        },
        {
          time: "Evening",
          timeSlot: "evening",
          title: "New Year's Eve gala dinner (hotel)",
          description:
            "Not included unless confirmed. The One Legian compulsory gala ~USD 18/adult · USD 15/child (4–11) per PDF.",
          inclusion: "optional",
          itemType: "restaurant",
          mealType: "dinner",
        },
        HOTEL("the-one-legian-bali", "The One Legian Bali (night 4)", LEGIAN_ROOM),
      ],
    },
    {
      title: "Day 10 — Welcome 2027 · Denpasar city tour",
      summary: "Relaxed morning · half-day Denpasar.",
      segmentId: "bh-kuta",
      activities: [
        {
          time: "Morning",
          timeSlot: "morning",
          title: "Relaxed start at the hotel",
          description: "Easy morning together before city sightseeing.",
          leisure: true,
          inclusion: "included",
        },
        {
          time: "Afternoon",
          timeSlot: "afternoon",
          title: "Denpasar city tour (half day)",
          description:
            "Kumbasari Traditional Market · Puputan Square · Bajra Sandhi Monument (exterior only — interior entrance not included). Pickup ~10:00 AM · up to ~5 hours per PDF.",
          inclusion: "included",
          itemType: "activity",
        },
        HOTEL("the-one-legian-bali", "The One Legian Bali (night 5)", LEGIAN_ROOM),
      ],
    },
    {
      title: "Day 11 — Farewell Bali",
      summary: "Checkout · airport transfer.",
      segmentId: "bh-kuta",
      activities: [
        {
          time: "Morning to noon",
          timeSlot: "morning_to_noon",
          title: "Checkout · Ngurah Rai airport transfer",
          description:
            "Check out by 12:00 noon · private transfer to airport for onward flight. Departure transfers 7:00 AM–7:30 PM per PDF · max wait 45 min · night surcharges before 10 AM / after 10 PM may apply.",
          inclusion: "included",
          itemType: "transport",
        },
      ],
    },
  ],
};

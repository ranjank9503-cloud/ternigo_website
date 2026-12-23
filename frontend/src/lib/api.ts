import type { ActivityLibraryDetails } from "@/lib/activityLibrary";
import { durationToDayCount } from "@/lib/duration";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export type FeaturedPackage = {
  slug: string;
  destinationSlug?: string;
  title: string;
  region: string;
  highlights: string;
  duration: string;
  durationNights?: number;
  durationDays?: number;
  image: string;
  alt: string;
  inquiryName: string;
  packagePrice?: number;
  packagePriceBasis?: "single" | "couple" | "group";
  priceCurrency?: string;
};

/** @deprecated use FeaturedPackage */
export type FeaturedDestination = FeaturedPackage;

export type TravelDestinationProfileSummary = {
  slug: string;
  name: string;
  /** Shorter label for forms / SEO titles (may differ from marketing `name`). */
  inquiryName?: string;
  destinationType: "Domestic" | "International";
  vibes: string[];
  recommendedDuration: string;
  featured: boolean;
  thumbnailImage: string;
  description: string;
};

export type InquiryDestination = {
  slug: string;
  name: string;
  featured: boolean;
  destinationSlug?: string;
};

export type SiteCatalog = {
  featuredPackages: FeaturedPackage[];
  /** @deprecated use featuredPackages */
  featuredDestinations: FeaturedPackage[];
  featuredDestinationProfiles: TravelDestinationProfileSummary[];
  inquiryDestinations: InquiryDestination[];
  travelStyles: string[];
  durations: string[];
};

export const EMPTY_SITE_CATALOG: SiteCatalog = {
  featuredPackages: [],
  featuredDestinations: [],
  featuredDestinationProfiles: [],
  inquiryDestinations: [],
  travelStyles: [],
  durations: [],
};

export async function fetchCatalog(): Promise<SiteCatalog> {
  const res = await fetch(`${API_BASE}/api/catalog`, {
    next: { revalidate: 60 },
  });

  if (!res.ok) {
    throw new Error("Could not load packages.");
  }

  return res.json() as Promise<SiteCatalog>;
}

export type PublicFaqItem = {
  id: string;
  question: string;
  answer: string;
};

export type PublicFaq = {
  items: PublicFaqItem[];
};

export const EMPTY_FAQ: PublicFaq = { items: [] };

export async function fetchFaq(): Promise<PublicFaq> {
  const res = await fetch(`${API_BASE}/api/faq`, {
    next: { revalidate: 60 },
  });
  if (!res.ok) {
    throw new Error("Could not load FAQ.");
  }
  return res.json() as Promise<PublicFaq>;
}

export type PackageSummary = {
  slug: string;
  destinationSlug?: string;
  inquiryName: string;
  featured: boolean;
  title: string;
  region: string;
  highlights: string;
  duration: string;
  durationNights?: number;
  durationDays?: number;
  image: string;
  alt: string;
  description: string;
  gallery?: string[];
  packagePrice?: number;
  packagePriceBasis?: "single" | "couple" | "group";
  priceCurrency?: string;
  /** Days in the saved itinerary template for this package (booking duration options). */
  itineraryDayCount?: number;
  /** Catalog travel style tags (themes) for browse/filter. */
  themes?: string[];
};

/** @deprecated use PackageSummary */
export type DestinationSummary = PackageSummary;

export type DestinationLibraryStay = {
  name: string;
  /** Seed/library identifier (not always a public URL slug). */
  slug?: string;
  /** Live property profile slug when matched (`/stays/[slug]`). */
  propertySlug?: string;
  location?: string;
  stayTier?: string;
  description?: string;
  image?: string;
  gallery?: string[];
};

export type DestinationLibraryActivity = {
  name: string;
  location?: string;
  description?: string;
  duration?: string;
  image?: string;
  gallery?: string[];
};

export type PropertySummary = {
  slug: string;
  destinationSlug: string;
  name: string;
  cityName?: string;
  place?: string;
  category?: string;
  subCategory: string[];
  vibes: string[];
  thumbnailImage: string;
  heroImages?: string[];
  virtualTourUrl?: string;
  reviews?: number;
  tentativePriceFrom?: number;
  /** Hotel overview — shown on itinerary stays when linked by propertySlug. */
  description?: string;
  roomTypes?: { name: string; description?: string; images?: string[] }[];
};

export type PropertyDestinationPolicy = {
  destinationSlug: string;
  destinationName: string;
  visaPolicy: string[];
  passportPolicy: string[];
  travellerConduct: { dos: string[]; donts: string[] };
  importantNotes: string[];
};

export type PropertyProfilePublic = Omit<PropertySummary, "roomTypes"> & {
  description: string;
  heroImages: string[];
  propertyVideo?: string;
  virtualTourUrl?: string;
  travellerStories: string[];
  roomTypes: {
    name: string;
    description?: string;
    images: string[];
    video?: string;
    amenities: string[];
    tentativePrice?: number;
    mealPlans: string[];
  }[];
  specialOffers?: string;
  inclusions: string[];
  exclusions: string[];
  addOns: { item: string; price: number }[];
  mapLocation?: { lat: number; lng: number };
  nearestAirport?: string;
  transferDetails: { type: string; duration: string }[];
  facilities: string[];
  activities: { name: string; type: string }[];
  attractionsNearby: { name: string; distance: string }[];
  bestTimeToVisit: string[];
  propertyPolicy: {
    checkIn?: string;
    checkOut?: string;
    cancellation?: string;
    children?: string;
    pets?: string;
    notes?: string;
  };
  houseRules: string[];
  destinationPolicy: PropertyDestinationPolicy | null;
};

export type TravelDestinationProfile = TravelDestinationProfileSummary & {
  description: string;
  visaFree: boolean;
  visaPolicy: string[];
  passportPolicy: string[];
  heroImages: string[];
  destinationVideo?: string;
  majorAttractions: { name: string; image?: string; desc?: string }[];
  airports: { code: string; name: string }[];
  localTransport: string[];
  timezone?: string;
  bestTimeToVisit: string[];
  season?: string;
  averageDailyBudget?: string;
  currency?: string;
  currencyConversionCalculator: boolean;
  powerPlugType?: string;
  simConnectivity?: string;
  spokenLanguages?: string;
  dietaryFoodInfo?: string;
  mustTryDishes: { name: string; desc?: string }[];
  placeRules: { dos: string[]; donts: string[] };
  packingEssentials: string[];
  safetyIndex?: string;
  scamsToAvoid: string[];
  emergencyNumbers: Record<string, string>;
  importantNotes: string[];
  relatedBlogIds?: string[];
  relatedItinerarySlugs?: string[];
  mapPin?: { lat: number; lng: number; zoom?: number };
  packages: PackageSummary[];
  properties: PropertySummary[];
  stays: DestinationLibraryStay[];
  activities: DestinationLibraryActivity[];
};

export type ItineraryInclusion = "included" | "optional";

export type ItineraryMealType = "breakfast" | "lunch" | "dinner" | "snack" | "other";

export type ItineraryTimeSlot =
  | "morning"
  | "noon"
  | "evening"
  | "full_day"
  | "morning_to_noon"
  | "noon_to_evening"
  | "morning_to_evening";

export type RouteTransportMode = "ferry" | "flight" | "car" | "train" | "boat";

export type ItineraryRouteStop = {
  /** Stable key for admin editors (persisted when present). */
  id?: string;
  label: string;
  transportToNext?: RouteTransportMode;
  transportLabel?: string;
};

export type ItinerarySegment = {
  id: string;
  locationName: string;
  nights: number;
};

export type ItineraryLibraryItemType =
  | "place"
  | "hotel"
  | "activity"
  | "restaurant"
  | "transport";

export type ItineraryActivity = {
  time: string;
  timeSlot?: ItineraryTimeSlot;
  title: string;
  description?: string;
  image?: string;
  /** From itinerary library — drives stay cards, etc. */
  itemType?: ItineraryLibraryItemType;
  /** Hotel tier label, e.g. "5-Star Luxury". */
  stayTier?: string;
  /** Linked property profile (admin hotels). */
  propertySlug?: string;
  roomTypeName?: string;
  /** Selected room category description (sqm, bed type, view, etc.). */
  roomDescription?: string;
  /** Room photos copied from the property profile when the stay is configured. */
  roomGallery?: string[];
  mealPlan?: string;
  /** Included stay line price (INR) — used when package price is summed from itinerary. */
  stayPrice?: number;
  upgradeTitle?: string;
  upgradePrice?: number;
  upgradeSelected?: boolean;
  gallery?: string[];
  /** Empty leisure slot — traveler can opt into add-ons. */
  leisure?: boolean;
  inclusion?: ItineraryInclusion;
  mealType?: ItineraryMealType;
  selected?: boolean;
  /** Add-on price in INR (optional activities). */
  price?: number;
  /** Copied from itinerary library activity catalog when present. */
  activityDetails?: ActivityLibraryDetails;
  /** HTTPS embed URL (Gecko Digital, Matterport, etc.). */
  virtualTourUrl?: string;
};

export type ItineraryDay = {
  dayNumber: number;
  date?: string;
  title: string;
  summary: string;
  segmentId?: string;
  image?: string;
  gallery?: string[];
  activities: ItineraryActivity[];
  customRequests: string[];
};

export type ItineraryResponse = {
  destinationSlug: string;
  dayCount: number;
  startDate?: string | null;
  segments?: ItinerarySegment[];
  route?: ItineraryRouteStop[];
  tripIncludes?: string;
  tripExcludes?: string;
  tripNotes?: string;
  packagePrice?: number;
  packagePriceBasis?: "single" | "couple" | "group";
  priceCurrency?: string;
  days: ItineraryDay[];
};

export type BookingContact = {
  fullName: string;
  email: string;
  phone: string;
  notes: string;
};

export type BookingParty = {
  adults: number;
  children: number;
  infants: number;
  pets: number;
};

export type BookingItineraryMeta = {
  segments?: ItinerarySegment[];
  route?: ItineraryRouteStop[];
  tripIncludes?: string;
  tripExcludes?: string;
  tripNotes?: string;
  packagePrice?: number;
  estimatedTotal?: number;
  party?: BookingParty & { total?: number };
};

export type BookingPayload = {
  destinationSlug: string;
  travelStyle: string;
  duration: string;
  startDate?: string;
  travelers: number;
  party?: BookingParty;
  days: ItineraryDay[];
  contact: BookingContact;
  packagePrice?: number;
  estimatedTotal?: number;
  walletApplyInr?: number;
  segments?: ItinerarySegment[];
  route?: ItineraryRouteStop[];
  tripIncludes?: string;
  tripExcludes?: string;
  tripNotes?: string;
  attribution?: Record<string, unknown>;
};

export type BookingRecord = BookingPayload & {
  id: string;
  destinationName: string;
  status: string;
  createdAt: string;
  userId?: string | null;
  shareToken?: string | null;
  finalizedAt?: string | null;
  itineraryMeta?: BookingItineraryMeta;
};

export async function fetchPackages(options?: { themeSlug?: string }): Promise<PackageSummary[]> {
  const themeSlug = options?.themeSlug?.trim();
  const qs = themeSlug ? `?themeSlug=${encodeURIComponent(themeSlug)}` : "";
  const res = await fetch(`${API_BASE}/api/packages${qs}`, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error("Could not load packages.");
  const data = await res.json();
  return data.packages as PackageSummary[];
}

/** @deprecated use fetchPackages */
export async function fetchDestinations(): Promise<PackageSummary[]> {
  return fetchPackages();
}

export async function fetchPackage(slug: string): Promise<PackageSummary> {
  const res = await fetch(`${API_BASE}/api/packages/${slug}`, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error("Package not found.");
  return res.json() as Promise<PackageSummary>;
}

/** @deprecated use fetchPackage */
export async function fetchDestination(slug: string): Promise<PackageSummary> {
  return fetchPackage(slug);
}

export async function fetchTravelDestinations(): Promise<TravelDestinationProfileSummary[]> {
  const res = await fetch(`${API_BASE}/api/destinations`, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error("Could not load destinations.");
  const data = await res.json();
  return data.destinations as TravelDestinationProfileSummary[];
}

export async function fetchTravelDestination(slug: string): Promise<TravelDestinationProfile> {
  const res = await fetch(`${API_BASE}/api/destinations/${slug}`, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error("Destination not found.");
  return res.json() as Promise<TravelDestinationProfile>;
}

export async function fetchProperty(slug: string): Promise<PropertyProfilePublic> {
  const res = await fetch(`${API_BASE}/api/properties/${slug}`, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error("Property not found.");
  return res.json() as Promise<PropertyProfilePublic>;
}

export async function fetchPropertiesForDestination(
  destinationSlug: string,
  options?: { noStore?: boolean },
): Promise<PropertySummary[]> {
  const params = new URLSearchParams({ destination: destinationSlug });
  const res = await fetch(`${API_BASE}/api/properties?${params}`, {
    ...(options?.noStore ? { cache: "no-store" as const } : { next: { revalidate: 60 } }),
  });
  if (!res.ok) throw new Error("Could not load properties.");
  const data = await res.json();
  return data.properties as PropertySummary[];
}

export async function fetchItinerary(
  slug: string,
  duration: string,
  startDate?: string,
): Promise<ItineraryResponse> {
  const dayCount = durationToDayCount(duration);
  const params = new URLSearchParams({
    duration,
    days: String(dayCount),
  });
  if (startDate) params.set("startDate", startDate);
  const res = await fetch(`${API_BASE}/api/packages/${slug}/itinerary?${params}`);
  if (!res.ok) throw new Error("Could not load itinerary.");
  return res.json() as Promise<ItineraryResponse>;
}

export async function submitBooking(
  payload: BookingPayload,
  options?: { authToken?: string | null },
): Promise<{ id: string }> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = options?.authToken;
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}/api/bookings`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data.error === "string" ? data.error : "Could not complete booking.";
    throw new Error(message);
  }
  return data as { id: string };
}

export async function fetchBooking(id: string): Promise<BookingRecord> {
  const res = await fetch(`${API_BASE}/api/bookings/${id}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Booking not found.");
  return res.json() as Promise<BookingRecord>;
}

export async function fetchSharedBooking(token: string): Promise<BookingRecord> {
  const res = await fetch(`${API_BASE}/api/bookings/shared/${encodeURIComponent(token)}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Itinerary link not found or not ready yet.");
  return res.json() as Promise<BookingRecord>;
}

export type PublicQuoteOption = {
  id: string;
  optionCode: string;
  label: string;
  packageLabel: string;
  itineraryDayCount: number | null;
  amountPaise: number;
  itinerarySharePath: string | null;
  isPrimary: boolean;
};

export type PublicQuotePayload = {
  quote: {
    quoteNumber: string | null;
    version: number;
    title: string;
    summary: string;
    amountPaise: number;
    currency: string;
    status: string;
    sentAt: string | null;
    expiresAt: string | null;
    acceptedAt: string | null;
    changeRequestAt: string | null;
    destinationLabel: string;
    contactFirstName: string;
  };
  options: PublicQuoteOption[];
  actions: {
    canAccept: boolean;
    canRequestChanges: boolean;
    blockReason: string;
    requiresOptionPick?: boolean;
  };
};

export async function fetchPublicQuote(token: string): Promise<PublicQuotePayload> {
  const res = await fetch(`${API_BASE}/api/quotes/public/${encodeURIComponent(token)}`, {
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "Quote link not found.");
  }
  return data as PublicQuotePayload;
}

export async function acceptPublicQuote(
  token: string,
  payload?: { dealItineraryOptionId?: string; optionCode?: string },
): Promise<PublicQuotePayload> {
  const res = await fetch(`${API_BASE}/api/quotes/public/${encodeURIComponent(token)}/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload ?? {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "Could not accept quote.");
  }
  return (data as { payload: PublicQuotePayload }).payload;
}

export async function submitPublicQuoteChangeRequest(
  token: string,
  note: string,
): Promise<PublicQuotePayload> {
  const res = await fetch(
    `${API_BASE}/api/quotes/public/${encodeURIComponent(token)}/change-request`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note }),
    },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "Could not send change request.");
  }
  return (data as { payload: PublicQuotePayload }).payload;
}

export type ConfirmSharedItineraryPayload =
  | {
      mode?: "signup";
      fullName: string;
      email: string;
      phone: string;
      password: string;
      referralCode?: string;
    }
  | {
      mode: "login";
      login: string;
      password: string;
    };

export async function confirmSharedItinerary(
  shareToken: string,
  payload: ConfirmSharedItineraryPayload | null,
  authToken?: string | null,
): Promise<{
  ok: boolean;
  alreadyConfirmed?: boolean;
  booking: BookingRecord;
  token: string;
}> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(
    `${API_BASE}/api/bookings/shared/${encodeURIComponent(shareToken)}/confirm`,
    {
      method: "POST",
      headers,
      body: JSON.stringify(payload ?? {}),
    },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data.error === "string" ? data.error : "Could not confirm itinerary.";
    throw new Error(message);
  }
  return data as {
    ok: boolean;
    alreadyConfirmed?: boolean;
    booking: BookingRecord;
    token: string;
  };
}

export { API_BASE };

export type JourneyInquiryPayload = {
  destination: string;
  travelStyle: string;
  duration: string;
  fullName: string;
  email: string;
  phone: string;
  notes?: string;
  /** Package / itinerary template the traveller selected (planner or homepage form). */
  packageSlug?: string;
  packageLabel?: string;
  itineraryDayCount?: number;
  tripContext?: Record<string, unknown>;
  attribution?: Record<string, unknown>;
};

export async function submitJourneyInquiry(
  payload: JourneyInquiryPayload,
): Promise<{ id: string }> {
  const res = await fetch(`${API_BASE}/api/journey-inquiries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const message =
      typeof data.error === "string" ? data.error : "Could not submit your request.";
    throw new Error(message);
  }

  return data as { id: string };
}

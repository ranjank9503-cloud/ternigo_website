import type { ActivityLibraryDetails } from "@/lib/activityLibrary";
import type {
  ItineraryActivity,
  ItineraryDay,
  ItineraryInclusion,
  ItineraryLibraryItemType,
  ItineraryMealType,
  ItineraryRouteStop,
  ItinerarySegment,
  ItineraryTimeSlot,
} from "@/lib/api";
import { API_BASE } from "@/lib/api";
import { getAdminToken } from "@/lib/adminAuth";
import type { AdminPermission, AdminSessionProfile } from "@/lib/adminPermissions";

export type AdminSummary = {
  inquiryCount: number;
  bookingCount: number;
  packageCount: number;
  itineraryCount: number;
  pendingBookings: number;
};

export type JourneyInquiryRecord = {
  id: string;
  destination: string;
  travelStyle: string;
  duration: string;
  fullName: string;
  email: string;
  phone: string;
  notes: string;
  createdAt: string;
};

export type AdminBookingRecord = {
  id: string;
  destinationSlug: string;
  destinationName: string;
  travelStyle: string;
  duration: string;
  startDate: string | null;
  travelers: number;
  days: ItineraryDay[];
  contact: {
    fullName: string;
    email: string;
    phone: string;
    notes: string;
  };
  status: string;
  createdAt: string;
  userId?: string | null;
  shareToken?: string | null;
  finalizedAt?: string | null;
  itineraryMeta?: {
    segments?: ItinerarySegment[];
    route?: ItineraryRouteStop[];
    tripIncludes?: string;
    tripExcludes?: string;
    tripNotes?: string;
    packagePrice?: number;
    estimatedTotal?: number;
  };
  segments?: ItinerarySegment[];
  route?: ItineraryRouteStop[];
  tripIncludes?: string;
  tripExcludes?: string;
  tripNotes?: string;
  packagePrice?: number;
  estimatedTotal?: number;
};

export type CatalogPlace = {
  slug: string;
  /** Parent travel destination profile slug */
  destinationSlug?: string;
  inquiryName: string;
  featured: boolean;
  /** When false, hidden from the public site (draft). */
  live?: boolean;
  title?: string;
  region?: string;
  highlights?: string;
  duration?: string;
  /** Package length — nights on ground (v2 builder). */
  durationNights?: number;
  /** Package length — calendar days (v2 builder). */
  durationDays?: number;
  image?: string;
  gallery?: string[];
  alt?: string;
  description?: string;
  packagePrice?: number;
  /** What the base price applies to: 1 person, 2 persons, or a group quote. */
  packagePriceBasis?: "single" | "couple" | "group";
  /** manual = use base price field; itinerary = sum included activity/stay line prices */
  packagePriceSource?: "manual" | "itinerary";
  priceCurrency?: string;
  /** Travel style tags (must match catalog travelStyles). */
  themes?: string[];
};

export type RawCatalog = {
  places: CatalogPlace[];
  travelStyles: string[];
  durations: string[];
};

export type DestinationProfile = {
  slug: string;
  name: string;
  inquiryName: string;
  featured: boolean;
  live?: boolean;
  destinationType: "Domestic" | "International";
  description: string;
  vibes: string[];
  visaFree: boolean;
  visaPolicy: string[];
  passportPolicy: string[];
  thumbnailImage: string;
  heroImages: string[];
  destinationVideo?: string;
  recommendedDuration: string;
  timezone?: string;
  bestTimeToVisit: string[];
  season?: string;
  averageDailyBudget?: string;
  currency?: string;
  currencyConversionCalculator?: boolean;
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
  relatedBlogIds: string[];
  relatedItinerarySlugs: string[];
  mapPin?: { lat: number; lng: number; zoom?: number };
  majorAttractions: { name: string; image?: string; desc?: string }[];
  airports: { code: string; name: string }[];
  localTransport: string[];
};

export type PropertyRoomType = {
  name: string;
  description?: string;
  images: string[];
  video?: string;
  amenities: string[];
  tentativePrice?: number;
  mealPlans: string[];
};

export type PropertyAddOn = {
  item: string;
  price: number;
};

export type PropertyTransfer = {
  type: string;
  duration: string;
};

export type PropertyOnSiteActivity = {
  name: string;
  type: string;
};

export type PropertyNearbyAttraction = {
  name: string;
  distance: string;
};

export type PropertyPolicyFields = {
  checkIn?: string;
  checkOut?: string;
  cancellation?: string;
  children?: string;
  pets?: string;
  notes?: string;
};

export type PropertyProfile = {
  slug: string;
  destinationSlug: string;
  name: string;
  cityName?: string;
  place?: string;
  description: string;
  category: string;
  subCategory: string[];
  vibes: string[];
  thumbnailImage: string;
  heroImages: string[];
  propertyVideo?: string;
  virtualTourUrl?: string;
  travellerStories: string[];
  /** Synced from review API — read-only in admin UI */
  reviews?: number;
  roomTypes: PropertyRoomType[];
  specialOffers?: string;
  inclusions: string[];
  exclusions: string[];
  addOns: PropertyAddOn[];
  mapLocation?: { lat: number; lng: number };
  nearestAirport?: string;
  transferDetails: PropertyTransfer[];
  facilities: string[];
  activities: PropertyOnSiteActivity[];
  attractionsNearby: PropertyNearbyAttraction[];
  bestTimeToVisit: string[];
  propertyPolicy: PropertyPolicyFields;
  houseRules: string[];
  live?: boolean;
};

export type ItineraryTemplateDay = {
  title: string;
  summary: string;
  segmentId?: string;
  image?: string;
  gallery?: string[];
  activities: ItineraryActivity[];
};

export type ItineraryTemplate = {
  days: ItineraryTemplateDay[];
  segments?: ItinerarySegment[];
  route?: ItineraryRouteStop[];
  tripIncludes?: string;
  tripExcludes?: string;
  /** Shown after inclusions / exclusions on the traveler itinerary. */
  tripNotes?: string;
};

export type { ItineraryLibraryItemType, ItineraryRouteStop, ItinerarySegment };

export type ItineraryLibraryItem = {
  id: string;
  type: ItineraryLibraryItemType;
  name: string;
  description?: string;
  location?: string;
  defaultTime?: string;
  defaultTimeSlot?: ItineraryTimeSlot;
  imageUrl?: string;
  gallery?: string[];
  /** Hotel stays */
  stayTier?: string;
  upgradeTitle?: string;
  upgradePrice?: number;
  /** For activities and meals: included in package or optional add-on. */
  inclusion?: ItineraryInclusion;
  /** For meals (restaurant type). */
  mealType?: ItineraryMealType;
  /** INR — especially for optional add-ons. */
  price?: number;
  /** Parent travel destination (hotels, activities, meals, etc.). */
  destinationSlug?: string;
  propertySlug?: string;
  roomTypes?: {
    name: string;
    description?: string;
    mealPlans?: string[];
    tentativePrice?: number;
  }[];
  syncedFromProperty?: boolean;
  virtualTourUrl?: string;
  /** Rich catalog metadata when type is `activity`. */
  activityDetails?: ActivityLibraryDetails;
};

export type ItineraryLibrary = {
  items: ItineraryLibraryItem[];
};

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAdminToken();
  if (!token) {
    throw new Error("Not signed in.");
  }

  const res = await fetch(`${API_BASE}/api/admin${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data.error === "string" ? data.error : "Request failed.";
    throw new Error(message);
  }

  return data as T;
}

export type AdminCrmRole = "admin" | "team_lead" | "lqe" | "travel_expert";

export type AdminUserRecord = {
  id: string;
  username: string;
  displayName: string;
  isSuperAdmin: boolean;
  isActive: boolean;
  permissions: AdminPermission[];
  crmRole?: AdminCrmRole;
  teamId?: string | null;
  employmentType?: "full_time" | "part_time";
  createdAt: string;
  updatedAt: string;
};

export type AdminRolePresetMeta = {
  key: string;
  label: string;
  isSuperAdmin: boolean;
  permissions: AdminPermission[];
};

export async function fetchAdminMe(): Promise<AdminSessionProfile> {
  const data = await adminFetch<{ admin: AdminSessionProfile }>("/me");
  return data.admin;
}

export async function fetchAdminUsersMeta(): Promise<{
  permissions: AdminPermission[];
  rolePresets: AdminRolePresetMeta[];
}> {
  return adminFetch("/users/meta");
}

export type AdminTravelerSearchHit = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
};

export async function adminSearchTravelers(query: string): Promise<AdminTravelerSearchHit[]> {
  const params = new URLSearchParams({ q: query });
  const res = await fetch(`${API_BASE}/api/admin/traveler-wallets/search?${params}`, {
    headers: { Authorization: `Bearer ${getAdminToken()}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "Search failed.");
  return data.travelers as AdminTravelerSearchHit[];
}

export async function adminFetchTravelerWallet(userId: string): Promise<{
  balanceInr: number;
  balancePaise: number;
}> {
  const res = await fetch(`${API_BASE}/api/admin/traveler-wallets/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${getAdminToken()}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "Could not load wallet.");
  return data;
}

export async function adminCreditTravelerWallet(body: {
  userId: string;
  amountInr: number;
  note?: string;
}): Promise<{ balanceInr: number; balancePaise: number }> {
  const res = await fetch(`${API_BASE}/api/admin/traveler-wallets/credit`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getAdminToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "Could not credit wallet.");
  return data;
}

export async function fetchAdminUsers(): Promise<AdminUserRecord[]> {
  const data = await adminFetch<{ users: AdminUserRecord[] }>("/users");
  return data.users;
}

export type AdminInviteResult = {
  sent: boolean;
  loginUrl?: string;
  to?: string;
  previewText?: string;
  error?: string;
};

export async function createAdminUserRecord(body: {
  username: string;
  password: string;
  displayName?: string;
  rolePreset?: string;
  isSuperAdmin?: boolean;
  permissions?: AdminPermission[];
  crmRole?: AdminCrmRole;
  teamId?: string | null;
  employmentType?: "full_time" | "part_time";
  workEmail?: string;
  sendInviteEmail?: boolean;
}): Promise<{ user: AdminUserRecord; invite: AdminInviteResult | null }> {
  const data = await adminFetch<{ user: AdminUserRecord; invite?: AdminInviteResult | null }>(
    "/users",
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );
  return { user: data.user, invite: data.invite ?? null };
}

export async function updateAdminUserRecord(
  id: string,
  body: {
    displayName?: string;
    password?: string;
    isActive?: boolean;
    rolePreset?: string;
    isSuperAdmin?: boolean;
    permissions?: AdminPermission[];
    crmRole?: AdminCrmRole;
    teamId?: string | null;
    employmentType?: "full_time" | "part_time";
  },
): Promise<AdminUserRecord> {
  const data = await adminFetch<{ user: AdminUserRecord }>(`/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
  return data.user;
}

export type CrmAssignmentPool = {
  id: string;
  label: string;
  strategy: string | null;
  allowedLeadTiers: string[];
  minAgentLevel: string;
  allowedDestinations: string[];
  isActive?: boolean;
  sortOrder: number;
};

export type CrmAutoAssignConfig = {
  enabled: boolean;
  strategy: "round_robin" | "least_load" | "weighted_round_robin";
  defaultMaxActiveLeads: number | null;
  applyOn: ("inquiry_ingest" | "manual_create")[];
  fallbackWhenAllAtCapacity: "team_lead" | "unassigned";
  skipAgentsAtCapacity: boolean;
  allowManualOverCapacity: boolean;
  capacity: {
    countMode: "all_non_closed" | "active_pipeline";
    activePipelineStatuses: string[];
    statusWeights: Record<string, number>;
    leadTierWeights: Record<string, number>;
    reservedHeadroom: number;
    reservedMinLeadTier: string;
    ingestCapPeriod: "none" | "day" | "week";
    ingestCapMax: number | null;
  };
  routing: {
    defaultPoolId: string;
    tierPoolMap: Record<string, string>;
    matchLocale: boolean;
    channelRules: Record<
      string,
      { poolId: string; strategy: string | null }
    >;
  };
  availability: {
    enabled: boolean;
    timezone: string;
    shiftStart: string;
    shiftEnd: string;
    weekendDays: number[];
    outsideShiftAction: "team_lead" | "unassigned" | "none";
    weekendAction: "team_lead" | "unassigned" | "none";
  };
};

export type CrmAgentSettingsRecord = {
  id: string;
  displayName: string;
  isTeamLead: boolean;
  isActive: boolean;
  sortOrder: number;
  maxActiveLeads: number | null;
  autoAssignEnabled: boolean;
  weight: number;
  activeLoad: number;
  atCapacity: boolean;
  assignmentPoolId?: string;
  allowedDestinations?: string[];
  excludedDestinations?: string[];
  allowedLeadTiers?: string[];
  agentLevel?: string;
  locale?: string;
  timezone?: string;
  shiftStart?: string;
  shiftEnd?: string;
  oooFrom?: string | null;
  oooTo?: string | null;
  backupAgentId?: string;
};

export async function fetchCrmAgentSettings(): Promise<{
  agents: CrmAgentSettingsRecord[];
  autoAssign: CrmAutoAssignConfig;
  pools?: CrmAssignmentPool[];
  fileMode?: boolean;
}> {
  return adminFetch("/crm/settings/agents");
}

export async function patchCrmAgentSettings(
  id: string,
  body: Partial<
    Pick<
      CrmAgentSettingsRecord,
      | "maxActiveLeads"
      | "autoAssignEnabled"
      | "weight"
      | "sortOrder"
      | "assignmentPoolId"
      | "allowedDestinations"
      | "excludedDestinations"
      | "allowedLeadTiers"
      | "agentLevel"
      | "locale"
      | "timezone"
      | "shiftStart"
      | "shiftEnd"
      | "oooFrom"
      | "oooTo"
      | "backupAgentId"
    >
  > & { isActive?: boolean },
): Promise<{ agent: CrmAgentSettingsRecord }> {
  return adminFetch(`/crm/settings/agents/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function patchCrmAutoAssignSettings(
  body: Partial<CrmAutoAssignConfig>,
): Promise<{ autoAssign: CrmAutoAssignConfig }> {
  return adminFetch("/crm/settings/auto-assign", {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function fetchAdminSummary(): Promise<AdminSummary> {
  return adminFetch<AdminSummary>("/summary");
}

export async function fetchAdminInquiries(): Promise<JourneyInquiryRecord[]> {
  const data = await adminFetch<{ inquiries: JourneyInquiryRecord[] }>("/inquiries");
  return data.inquiries;
}

export async function fetchAdminBookings(): Promise<AdminBookingRecord[]> {
  const data = await adminFetch<{ bookings: AdminBookingRecord[] }>("/bookings");
  return data.bookings;
}

export async function fetchAdminBooking(id: string): Promise<AdminBookingRecord> {
  const data = await adminFetch<{ booking: AdminBookingRecord }>(`/bookings/${id}`);
  return data.booking;
}

export async function updateAdminBookingStatus(
  id: string,
  status: string,
): Promise<AdminBookingRecord> {
  const data = await adminFetch<{ booking: AdminBookingRecord }>(`/bookings/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  return data.booking;
}

export type AdminBookingItineraryUpdate = {
  days: ItineraryDay[];
  segments?: ItinerarySegment[];
  route?: ItineraryRouteStop[];
  tripIncludes?: string;
  tripExcludes?: string;
  tripNotes?: string;
  packagePrice?: number;
  estimatedTotal?: number;
};

export async function saveAdminBookingItinerary(
  id: string,
  payload: AdminBookingItineraryUpdate,
): Promise<AdminBookingRecord> {
  const data = await adminFetch<{ booking: AdminBookingRecord }>(`/bookings/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
  return data.booking;
}

export async function finalizeAdminBookingShare(id: string): Promise<AdminBookingRecord> {
  const data = await adminFetch<{ booking: AdminBookingRecord }>(`/bookings/${id}/finalize-share`, {
    method: "POST",
  });
  return data.booking;
}

export function customerItineraryShareUrl(shareToken: string): string {
  if (typeof window !== "undefined") {
    return `${window.location.origin}/booking/shared/${shareToken}`;
  }
  const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return `${base.replace(/\/$/, "")}/booking/shared/${shareToken}`;
}

export async function fetchAdminCatalog(): Promise<RawCatalog> {
  return adminFetch<RawCatalog>("/catalog");
}

export async function fetchAdminDestinationProfiles(): Promise<DestinationProfile[]> {
  const data = await adminFetch<{ destinations: DestinationProfile[] }>("/destination-profiles");
  return data.destinations;
}

export async function saveAdminDestinationProfiles(
  destinations: DestinationProfile[],
): Promise<DestinationProfile[]> {
  const data = await adminFetch<{ destinations: DestinationProfile[] }>("/destination-profiles", {
    method: "PUT",
    body: JSON.stringify({ destinations }),
  });
  return data.destinations;
}

export async function fetchAdminPropertyProfiles(): Promise<PropertyProfile[]> {
  const data = await adminFetch<{ properties: PropertyProfile[] }>("/property-profiles");
  return data.properties;
}

export async function saveAdminPropertyProfiles(
  properties: PropertyProfile[],
): Promise<PropertyProfile[]> {
  const data = await adminFetch<{ properties: PropertyProfile[] }>("/property-profiles", {
    method: "PUT",
    body: JSON.stringify({ properties }),
  });
  return data.properties;
}

export async function saveAdminCatalog(catalog: RawCatalog): Promise<RawCatalog> {
  return adminFetch<RawCatalog>("/catalog", {
    method: "PUT",
    body: JSON.stringify(catalog),
  });
}

export async function fetchAdminItineraries(): Promise<Record<string, ItineraryTemplateDay[] | ItineraryTemplate>> {
  const data = await adminFetch<{
    templates: Record<string, ItineraryTemplateDay[] | ItineraryTemplate>;
  }>("/itineraries");
  return data.templates;
}

export async function saveAdminItinerary(slug: string, template: ItineraryTemplate): Promise<void> {
  await adminFetch(`/itineraries/${slug}`, {
    method: "PUT",
    body: JSON.stringify(template),
  });
}

export type PdfCatalogSuggestions = {
  title?: string;
  inquiryName?: string;
  duration?: string;
  durationNights?: number;
  durationDays?: number;
  packagePrice?: number;
  packagePriceBasis?: "single" | "couple" | "group";
  packagePriceSource?: "manual";
  highlights?: string;
  region?: string;
};

export type ItineraryPdfImportResult = {
  template: ItineraryTemplate;
  catalogSuggestions?: PdfCatalogSuggestions | null;
  meta?: {
    dayCount?: number;
    segmentCount?: number;
    model?: string;
    anchors?: {
      durationDays?: number | null;
      durationNights?: number | null;
      originCity?: string;
      airline?: string;
      startingPriceInr?: number | null;
      departureDates?: string;
      hotelTableCaptured?: boolean;
      packagePriceBasis?: "single" | "couple" | "group";
    };
    catalog?: { durationSource?: string; priceSource?: string; priceCurrency?: string };
  };
  extraction?: { pageCount?: number; textChars?: number };
};

export async function importItineraryFromPdf(
  file: File,
  opts?: {
    destinationSlug?: string;
    packageTitle?: string;
    contextNotes?: string;
  },
): Promise<ItineraryPdfImportResult> {
  const token = getAdminToken();
  if (!token) throw new Error("Not signed in.");

  const form = new FormData();
  form.append("pdf", file);
  if (opts?.destinationSlug) form.append("destinationSlug", opts.destinationSlug);
  if (opts?.packageTitle) form.append("packageTitle", opts.packageTitle);
  if (opts?.contextNotes) form.append("contextNotes", opts.contextNotes);

  const res = await fetch(`${API_BASE}/api/admin/itineraries/import-pdf`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "PDF import failed.");
  }
  return data as ItineraryPdfImportResult;
}

export async function fetchItineraryLibrary(): Promise<ItineraryLibrary> {
  return adminFetch<ItineraryLibrary>("/itinerary-library");
}

export async function saveItineraryLibrary(library: ItineraryLibrary): Promise<ItineraryLibrary> {
  return adminFetch<ItineraryLibrary>("/itinerary-library", {
    method: "PUT",
    body: JSON.stringify(library),
  });
}

export async function uploadAdminMedia(
  file: File,
  segment: string,
): Promise<{ key: string; url: string }> {
  const token = getAdminToken();
  if (!token) throw new Error("Not signed in.");

  const form = new FormData();
  form.append("image", file);
  form.append("segment", segment);

  const res = await fetch(`${API_BASE}/api/admin/media/upload`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "Upload failed.");
  }
  return data as { key: string; url: string };
}

export type AdminFaqItem = {
  id: string;
  question: string;
  answer: string;
  published?: boolean;
  sortOrder?: number;
};

export type AdminFaqDocument = {
  items: AdminFaqItem[];
};

export async function fetchAdminFaq(): Promise<AdminFaqDocument> {
  return adminFetch<AdminFaqDocument>("/faq");
}

export async function saveAdminFaq(items: AdminFaqItem[]): Promise<AdminFaqDocument> {
  return adminFetch<AdminFaqDocument>("/faq", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });
}

export type AdminPageSeoEntry = {
  key: string;
  path: string;
  label: string;
  defaultTitle: string;
  defaultDescription: string;
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  noIndex: boolean;
  effectiveTitle: string;
  effectiveDescription: string;
};

export type AdminPageSeoDocument = {
  pages: AdminPageSeoEntry[];
};

export type PageSeoOverrideInput = {
  title?: string;
  description?: string;
  ogTitle?: string;
  ogDescription?: string;
  noIndex?: boolean;
};

export async function fetchAdminPageSeo(): Promise<AdminPageSeoDocument> {
  return adminFetch<AdminPageSeoDocument>("/page-seo");
}

export async function saveAdminPageSeo(
  overrides: Record<string, PageSeoOverrideInput>,
): Promise<AdminPageSeoDocument> {
  return adminFetch<AdminPageSeoDocument>("/page-seo", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ overrides }),
  });
}

export async function fetchAdminMediaPreview(key: string): Promise<{ url: string }> {
  const token = getAdminToken();
  if (!token) throw new Error("Not signed in.");
  const params = new URLSearchParams({ key });
  const res = await fetch(`${API_BASE}/api/admin/media/preview?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "Preview failed.");
  }
  return data as { url: string };
}

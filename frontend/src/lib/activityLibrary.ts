/** Catalog fields for itinerary library items with type `activity`. */

export type ActivityExecutionType = "private" | "shared" | "self_guided";

export type ActivityCancellationPolicy =
  | "fully_refundable_24h"
  | "non_refundable"
  | "weather_dependent";

export type ActivityTransferMode = "hotel_pickup" | "meet_at_checkpoint" | "not_included";

export type ActivityOperatingTime = {
  startTime?: string;
  endTime?: string;
};

export type ActivityChildPricing = {
  childPrice?: number;
  childMaxAge?: number;
  infantFree?: boolean;
};

export type ActivityCheckpoint = {
  label?: string;
  lat?: number;
  lng?: number;
};

export type ActivityTransferDetails = {
  mode: ActivityTransferMode;
  checkpoint?: ActivityCheckpoint;
};

export type ActivityAgeRestrictions = {
  minAge?: number;
  healthWarning?: string;
};

export type ActivityLibraryDetails = {
  /** URL slug; auto-derived from name when empty. */
  slug?: string;
  /** Parent destination profile slug (relational key). */
  destinationSlug?: string;
  categoryTags?: string[];
  executionType?: ActivityExecutionType;
  duration?: string;
  operatingTime?: ActivityOperatingTime;
  adultPrice?: number;
  childPricing?: ActivityChildPricing;
  inclusions?: string[];
  exclusions?: string[];
  transferDetails?: ActivityTransferDetails;
  whatToBring?: string[];
  ageRestrictions?: ActivityAgeRestrictions;
  cancellationPolicy?: ActivityCancellationPolicy;
};

export const ACTIVITY_EXECUTION_LABELS: Record<ActivityExecutionType, string> = {
  private: "Private",
  shared: "Shared (SIC)",
  self_guided: "Self-guided",
};

export const ACTIVITY_CANCELLATION_LABELS: Record<ActivityCancellationPolicy, string> = {
  fully_refundable_24h: "Fully refundable (24h)",
  non_refundable: "Non-refundable",
  weather_dependent: "Weather dependent",
};

export const ACTIVITY_TRANSFER_LABELS: Record<ActivityTransferMode, string> = {
  hotel_pickup: "Hotel pickup included",
  meet_at_checkpoint: "Meet at checkpoint",
  not_included: "Transfer not included",
};

export const ACTIVITY_CATEGORY_SUGGESTIONS = [
  "Adventure",
  "Cultural",
  "Water Sports",
  "Nightlife",
  "Nature",
  "Food & Drink",
  "Wellness",
  "Family",
] as const;

export const ACTIVITY_DURATION_SUGGESTIONS = [
  "2 Hours",
  "4 Hours",
  "Half Day",
  "Full Day",
  "Multi-day",
] as const;

export function slugifyActivityName(name: string): string {
  return String(name ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function defaultActivityLibraryDetails(): ActivityLibraryDetails {
  return {
    slug: "",
    destinationSlug: "",
    categoryTags: [],
    executionType: "private",
    duration: "",
    operatingTime: {},
    childPricing: { infantFree: false },
    inclusions: [],
    exclusions: [],
    transferDetails: { mode: "hotel_pickup" },
    whatToBring: [],
    ageRestrictions: {},
    cancellationPolicy: "fully_refundable_24h",
  };
}

export function mergeActivityLibraryDetails(
  patch?: Partial<ActivityLibraryDetails> | null,
): ActivityLibraryDetails {
  const base = defaultActivityLibraryDetails();
  if (!patch) return base;
  return {
    ...base,
    ...patch,
    operatingTime: { ...base.operatingTime, ...patch.operatingTime },
    childPricing: { ...base.childPricing, ...patch.childPricing },
    transferDetails: {
      mode:
        patch.transferDetails?.mode ??
        base.transferDetails?.mode ??
        "hotel_pickup",
      checkpoint: {
        ...base.transferDetails?.checkpoint,
        ...patch.transferDetails?.checkpoint,
      },
    },
    ageRestrictions: { ...base.ageRestrictions, ...patch.ageRestrictions },
    categoryTags: patch.categoryTags ?? base.categoryTags,
    inclusions: patch.inclusions ?? base.inclusions,
    exclusions: patch.exclusions ?? base.exclusions,
    whatToBring: patch.whatToBring ?? base.whatToBring,
  };
}

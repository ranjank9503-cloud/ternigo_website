import type { AdminBookingItineraryUpdate, AdminBookingRecord } from "@/lib/adminApi";

export function resolveBookingPackagePrice(booking: AdminBookingRecord): number | undefined {
  const value = booking.packagePrice ?? booking.itineraryMeta?.packagePrice;
  return typeof value === "number" && value > 0 ? value : undefined;
}

export function resolveBookingEstimatedTotal(booking: AdminBookingRecord): number | undefined {
  const value = booking.estimatedTotal ?? booking.itineraryMeta?.estimatedTotal;
  return typeof value === "number" && value > 0 ? value : undefined;
}

export function adminBookingItineraryUpdateFromRecord(
  booking: AdminBookingRecord,
  overrides: Partial<AdminBookingItineraryUpdate> = {},
): AdminBookingItineraryUpdate {
  return {
    days: overrides.days ?? booking.days,
    segments:
      overrides.segments ?? booking.segments ?? booking.itineraryMeta?.segments ?? [],
    route: overrides.route ?? booking.route ?? booking.itineraryMeta?.route ?? [],
    tripIncludes:
      overrides.tripIncludes ??
      booking.tripIncludes ??
      booking.itineraryMeta?.tripIncludes ??
      "",
    tripExcludes:
      overrides.tripExcludes ??
      booking.tripExcludes ??
      booking.itineraryMeta?.tripExcludes ??
      "",
    tripNotes:
      overrides.tripNotes ??
      booking.tripNotes ??
      booking.itineraryMeta?.tripNotes ??
      "",
    packagePrice:
      overrides.packagePrice !== undefined
        ? overrides.packagePrice
        : resolveBookingPackagePrice(booking),
    estimatedTotal:
      overrides.estimatedTotal !== undefined
        ? overrides.estimatedTotal
        : resolveBookingEstimatedTotal(booking),
  };
}

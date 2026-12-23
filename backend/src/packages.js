/**
 * Bookable packages (itinerary templates + catalog marketing fields).
 * Re-exports from destinations.js — historical module name.
 */
export {
  buildItinerary,
  buildItineraryPublic,
  durationToDayCount,
  getDestinationBySlug as getPackageBySlug,
  getDestinationBySlugPublic as getPackageBySlugPublic,
  listDestinations as listPackages,
  listDestinationsPublic as listPackagesPublic,
  saveItineraryForSlug,
  deleteItinerarySlug,
  getItineraryTemplates,
  hydrateTemplatesCache,
  clearTemplatesCache,
} from "./destinations.js";

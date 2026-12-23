import {
  saveAdminCatalog,
  saveAdminItinerary,
  type CatalogPlace,
  type ItineraryTemplate,
  type RawCatalog,
} from "@/lib/adminApi";
import { enrichCatalogPlaceDuration } from "@/lib/packageCatalogMeta";

export type PersistPackageV2Result = {
  catalog: RawCatalog;
  placeIndex: number;
  place: CatalogPlace;
};

export async function persistPackageV2({
  catalog,
  placeIndex,
  place,
  template,
  isNew,
}: {
  catalog: RawCatalog;
  placeIndex: number;
  place: CatalogPlace;
  template: ItineraryTemplate;
  isNew: boolean;
}): Promise<PersistPackageV2Result> {
  const normalizedPlace = enrichCatalogPlaceDuration(place);
  const places = [...catalog.places];
  if (isNew || placeIndex < 0) {
    places.push(normalizedPlace);
  } else {
    places[placeIndex] = normalizedPlace;
  }

  const saved = await saveAdminCatalog({ ...catalog, places });
  const savedIndex = isNew || placeIndex < 0 ? saved.places.length - 1 : placeIndex;
  const savedPlace = saved.places[savedIndex];
  const savedSlug = savedPlace.slug.trim();

  if (savedSlug && template.days.length > 0) {
    await saveAdminItinerary(savedSlug, template);
  }

  return { catalog: saved, placeIndex: savedIndex, place: savedPlace };
}

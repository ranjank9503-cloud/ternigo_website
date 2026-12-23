"use client";

import AdminShell from "@/components/admin/AdminShell";
import ItineraryDayEditor, { activityFromLibrary } from "@/components/admin/ItineraryDayEditor";
import ItineraryTemplateMetaEditor from "@/components/admin/ItineraryTemplateMetaEditor";
import ItineraryBuilderInsights from "@/components/admin/itinerary-builder/ItineraryBuilderInsights";
import ItineraryBuilderLayout from "@/components/admin/itinerary-builder/ItineraryBuilderLayout";
import ItineraryBuilderTripPanel from "@/components/admin/itinerary-builder/ItineraryBuilderTripPanel";
import ItineraryTemplateClonePanel from "@/components/admin/itinerary-builder/ItineraryTemplateClonePanel";
import ItineraryPdfImportPanel from "@/components/admin/itinerary-builder/ItineraryPdfImportPanel";
import PackageEditorVersionBanner from "@/components/admin/PackageEditorVersionBanner";
import {
  fetchAdminCatalog,
  fetchAdminDestinationProfiles,
  fetchAdminItineraries,
  fetchAdminPropertyProfiles,
  fetchItineraryLibrary,
  type CatalogPlace,
  type PropertyProfile,
  type ItineraryLibraryItem,
  type ItineraryTemplate,
  type RawCatalog,
} from "@/lib/adminApi";
import { buildItineraryCloneOptions } from "@/lib/itineraryCloneOptions";
import { persistPackageV2 } from "@/lib/persistPackageV2";
import {
  packageEditHref,
  packageListHref,
  resolvePackageIndex,
} from "@/lib/adminPackageRoutes";
import { filterLibraryForDestination } from "@/lib/itineraryLibraryDestinations";
import { parseItineraryTemplate } from "@/lib/itineraryTemplate";
import { useItineraryAutosave } from "@/lib/useItineraryAutosave";
import {
  itineraryBuilderSnapshot,
  useBeforeUnloadWhenDirty,
  useItinerarySaveShortcut,
} from "@/lib/useItineraryBuilderDirty";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { resolveDisplayPackagePrice } from "@/lib/packagePriceFromItinerary";
import {
  enrichCatalogPlaceDuration,
  suggestedPackageDuration,
} from "@/lib/packageCatalogMeta";
import { applyPdfCatalogSuggestions } from "@/lib/pdfCatalogSuggestions";
import { useCallback, useEffect, useMemo, useState } from "react";

const BUILDER_FORM_ID = "package-v2-builder-form";

function emptyPlace(): CatalogPlace {
  return {
    slug: "",
    inquiryName: "",
    featured: false,
    live: true,
    title: "",
    region: "",
    highlights: "",
    duration: "",
    image: "",
    gallery: [],
    alt: "",
    description: "",
    packagePriceBasis: "couple",
  };
}

export default function AdminPackageEditV2Page() {
  const params = useParams();
  const editKey = String(params.editKey ?? "");
  const router = useRouter();

  const [catalog, setCatalog] = useState<RawCatalog | null>(null);
  const [placeIndex, setPlaceIndex] = useState<number>(-1);
  const [place, setPlace] = useState<CatalogPlace>(emptyPlace());
  const [template, setTemplate] = useState<ItineraryTemplate>({
    days: [],
    segments: [],
    route: [],
    tripIncludes: "",
    tripExcludes: "",
    tripNotes: "",
  });
  const [library, setLibrary] = useState<ItineraryLibraryItem[]>([]);
  const [propertyProfiles, setPropertyProfiles] = useState<PropertyProfile[]>([]);
  const [destinationOptions, setDestinationOptions] = useState<{ slug: string; name: string }[]>(
    [],
  );
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [quickAddDay, setQuickAddDay] = useState(0);
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [templatesBySlug, setTemplatesBySlug] = useState<
    Record<string, ItineraryTemplate | ItineraryTemplate["days"]>
  >({});

  const isNew = editKey === "new";

  const scrollToDay = useCallback((dayIndex: number) => {
    document.getElementById(`itinerary-day-${dayIndex}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, []);

  const packageDestinationSlug = place.destinationSlug ?? place.slug;
  const destinationSlugs = useMemo(
    () => destinationOptions.map((d) => d.slug),
    [destinationOptions],
  );
  const scopedLibrary = useMemo(
    () => filterLibraryForDestination(library, packageDestinationSlug, destinationSlugs),
    [library, packageDestinationSlug, destinationSlugs],
  );
  const cloneOptions = useMemo(
    () => (catalog ? buildItineraryCloneOptions(catalog, templatesBySlug) : []),
    [catalog, templatesBySlug],
  );
  const displayPackagePrice = useMemo(
    () =>
      resolveDisplayPackagePrice(
        place.packagePrice,
        place.packagePriceSource,
        template.days,
      ),
    [place.packagePrice, place.packagePriceSource, template.days],
  );

  useEffect(() => {
    Promise.all([
      fetchAdminCatalog(),
      fetchAdminItineraries(),
      fetchItineraryLibrary(),
      fetchAdminDestinationProfiles(),
      fetchAdminPropertyProfiles(),
    ])
      .then(([cat, templates, lib, destinations, properties]) => {
        setCatalog(cat);
        setTemplatesBySlug(templates);
        setLibrary(lib.items);
        setPropertyProfiles(properties);
        setDestinationOptions(destinations.map((d) => ({ slug: d.slug, name: d.name })));

        const index = resolvePackageIndex(cat.places, editKey);
        if (!isNew && index === -2) {
          setError("Package not found.");
          return;
        }

        setPlaceIndex(index);
        const current = index >= 0 ? cat.places[index] : emptyPlace();
        const loadedPlace = enrichCatalogPlaceDuration({
          ...current,
          gallery: current.gallery ?? [],
          packagePriceBasis: current.packagePriceBasis ?? "couple",
        });
        setPlace(loadedPlace);
        const slug = current.slug.trim();
        const parsed = slug
          ? parseItineraryTemplate(templates[slug])
          : { days: [], segments: [], route: [], tripIncludes: "", tripExcludes: "", tripNotes: "" };
        setTemplate(parsed);
        setSavedSnapshot(itineraryBuilderSnapshot(loadedPlace, parsed));
        setLastSavedAt(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [editKey, isNew]);

  const isDirty =
    savedSnapshot !== null &&
    itineraryBuilderSnapshot(place, template) !== savedSnapshot;
  useBeforeUnloadWhenDirty(isDirty);
  useItinerarySaveShortcut(BUILDER_FORM_ID, Boolean(catalog));

  const uploadSegment = `packages/${place.slug.trim() || "draft"}`;
  const slug = place.slug.trim();

  const persistPackage = useCallback(
    async (opts?: { navigateIfNew?: boolean }) => {
      if (!catalog) return;
      if (!place.inquiryName.trim()) {
        throw new Error("Inquiry name is required before saving.");
      }
      const wasNew = isNew || placeIndex < 0;
      const result = await persistPackageV2({
        catalog,
        placeIndex,
        place,
        template,
        isNew: wasNew,
      });
      setCatalog(result.catalog);
      setPlaceIndex(result.placeIndex);
      setPlace({ ...result.place, gallery: result.place.gallery ?? [] });
      setSavedSnapshot(itineraryBuilderSnapshot(result.place, template));
      setLastSavedAt(new Date());
      const savedSlug = result.place.slug.trim();
      if (opts?.navigateIfNew && wasNew && savedSlug) {
        router.replace(packageEditHref(result.place, result.placeIndex, "v2"));
      }
    },
    [catalog, isNew, place, placeIndex, router, template],
  );

  const { autosaveStatus } = useItineraryAutosave({
    enabled: Boolean(catalog) && isDirty && !saving && place.inquiryName.trim().length > 0,
    isDirty,
    onAutosave: () => persistPackage({ navigateIfNew: true }),
  });

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!catalog) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await persistPackage({ navigateIfNew: true });
      setMessage("Package saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  function handleQuickAdd(item: ItineraryLibraryItem) {
    const dayIndex = Math.min(quickAddDay, Math.max(0, template.days.length - 1));
    if (template.days.length === 0) return;
    setTemplate((t) => {
      const days = [...t.days];
      const day = days[dayIndex];
      days[dayIndex] = {
        ...day,
        activities: [...day.activities, activityFromLibrary(item)],
      };
      return { ...t, days };
    });
  }

  const title = isNew ? "New package" : place.inquiryName || "Edit package";
  const bannerIndex = placeIndex >= 0 ? placeIndex : 0;

  if (!catalog && !error) {
    return (
      <AdminShell>
        <p className="text-slate-600">Loading…</p>
      </AdminShell>
    );
  }

  if (error && !catalog) {
    return (
      <AdminShell>
        <p className="text-sm text-red-600">{error}</p>
        <Link href={packageListHref("v2")} className="mt-4 inline-block text-sky-800 hover:underline">
          ← Back to packages (v2)
        </Link>
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <div className="flex h-full min-h-0 flex-col overflow-hidden">
        <PackageEditorVersionBanner version="v2" place={place} placeIndex={bannerIndex} />
        <form
          id={BUILDER_FORM_ID}
          onSubmit={onSave}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
        <ItineraryBuilderLayout
          formId={BUILDER_FORM_ID}
          backHref={packageListHref("v2")}
          backLabel="All packages (v2)"
          title={title}
          subtitle={slug ? `Slug: ${slug}` : "Save to generate slug from inquiry name"}
          error={error}
          message={message}
          saving={saving}
          saveLabel="Save package"
          isDirty={isDirty}
          lastSavedAt={lastSavedAt}
          status={place.live !== false ? "live" : "draft"}
          autosaveStatus={autosaveStatus}
          leftPanel={
            <>
              <ItineraryBuilderTripPanel
                title={title}
                slug={slug || "draft"}
                editable={{
                  place,
                  onChange: setPlace,
                  uploadSegment,
                  featured: place.featured,
                  onFeaturedChange: (featured) => setPlace({ ...place, featured }),
                  live: place.live !== false,
                  onLiveChange: (live) =>
                    setPlace({
                      ...place,
                      live,
                      ...(live ? {} : { featured: false }),
                    }),
                  destinationOptions,
                  themeOptions: catalog?.travelStyles ?? [],
                }}
              />
              <ItineraryTemplateClonePanel
                currentSlug={slug}
                options={cloneOptions}
                templatesBySlug={templatesBySlug}
                onApply={setTemplate}
              />
              <ItineraryPdfImportPanel
                destinationSlug={packageDestinationSlug}
                packageTitle={place.inquiryName || place.title}
                currentTemplate={template}
                onApply={(next) => {
                  setTemplate(next);
                  setMessage("Itinerary draft applied from PDF — review and save.");
                  setError("");
                }}
                onCatalogSuggestions={(suggestions) => {
                  if (!suggestions) return;
                  setPlace((prev) => applyPdfCatalogSuggestions(prev, suggestions));
                  setMessage("Itinerary + catalog fields updated from PDF — review and save.");
                }}
              />
              <ItineraryTemplateMetaEditor
                template={template}
                onChange={setTemplate}
                variant="sidebar"
              />
            </>
          }
          rightPanel={
            <ItineraryBuilderInsights
              title={place.inquiryName || title}
              template={template}
              library={scopedLibrary}
              heroImage={place.image}
              durationLabel={place.duration}
              packagePrice={displayPackagePrice}
              packagePriceBasis={place.packagePriceBasis}
              packagePriceSource={place.packagePriceSource}
              destinationSlug={packageDestinationSlug}
              propertyProfiles={propertyProfiles}
              selectedDayIndex={quickAddDay}
              onSelectedDayChange={setQuickAddDay}
              onQuickAdd={handleQuickAdd}
              onScrollToDay={scrollToDay}
              onSuggestDuration={(dayCount) =>
                setPlace({ ...place, ...suggestedPackageDuration(dayCount) })
              }
            />
          }
        >
          <ItineraryDayEditor
            days={template.days}
            onChange={(days) => setTemplate((t) => ({ ...t, days }))}
            library={scopedLibrary}
            propertyProfiles={propertyProfiles}
            segments={template.segments}
            mediaSegment={`${uploadSegment}/itinerary`}
          />
        </ItineraryBuilderLayout>
        </form>
      </div>
    </AdminShell>
  );
}

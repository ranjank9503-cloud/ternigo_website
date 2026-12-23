"use client";

import AdminShell from "@/components/admin/AdminShell";
import ItineraryDayEditor, { activityFromLibrary } from "@/components/admin/ItineraryDayEditor";
import ItineraryTemplateMetaEditor from "@/components/admin/ItineraryTemplateMetaEditor";
import ItineraryBuilderInsights from "@/components/admin/itinerary-builder/ItineraryBuilderInsights";
import ItineraryBuilderLayout from "@/components/admin/itinerary-builder/ItineraryBuilderLayout";
import ItineraryBuilderTripPanel from "@/components/admin/itinerary-builder/ItineraryBuilderTripPanel";
import ItineraryTemplateClonePanel from "@/components/admin/itinerary-builder/ItineraryTemplateClonePanel";
import ItineraryPdfImportPanel from "@/components/admin/itinerary-builder/ItineraryPdfImportPanel";
import {
  fetchAdminCatalog,
  fetchAdminItineraries,
  fetchAdminPropertyProfiles,
  fetchItineraryLibrary,
  saveAdminItinerary,
  type CatalogPlace,
  type PropertyProfile,
  type ItineraryLibraryItem,
  type ItineraryTemplate,
  type RawCatalog,
} from "@/lib/adminApi";
import { buildItineraryCloneOptions } from "@/lib/itineraryCloneOptions";
import { packageEditHref, resolvePackageIndex } from "@/lib/adminPackageRoutes";
import { filterLibraryForDestination } from "@/lib/itineraryLibraryDestinations";
import { parseItineraryTemplate } from "@/lib/itineraryTemplate";
import { useItineraryAutosave } from "@/lib/useItineraryAutosave";
import {
  itineraryBuilderSnapshot,
  useBeforeUnloadWhenDirty,
  useItinerarySaveShortcut,
} from "@/lib/useItineraryBuilderDirty";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

const BUILDER_FORM_ID = "itinerary-builder-form";

export default function AdminItineraryEditPage() {
  const params = useParams();
  const slug = decodeURIComponent(String(params.slug ?? ""));
  const [label, setLabel] = useState(slug);
  const [place, setPlace] = useState<CatalogPlace | null>(null);
  const [packageHref, setPackageHref] = useState<string | undefined>();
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
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [quickAddDay, setQuickAddDay] = useState(0);
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [catalog, setCatalog] = useState<RawCatalog | null>(null);
  const [templatesBySlug, setTemplatesBySlug] = useState<
    Record<string, ItineraryTemplate | ItineraryTemplate["days"]>
  >({});

  const scrollToDay = useCallback((dayIndex: number) => {
    document.getElementById(`itinerary-day-${dayIndex}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, []);

  const packageDestinationSlug = place?.destinationSlug ?? place?.slug ?? "";
  const scopedLibrary = useMemo(
    () => filterLibraryForDestination(library, packageDestinationSlug),
    [library, packageDestinationSlug],
  );
  const cloneOptions = useMemo(
    () => (catalog ? buildItineraryCloneOptions(catalog, templatesBySlug) : []),
    [catalog, templatesBySlug],
  );

  useEffect(() => {
    Promise.all([
      fetchAdminCatalog(),
      fetchAdminItineraries(),
      fetchItineraryLibrary(),
      fetchAdminPropertyProfiles(),
    ])
      .then(([cat, templates, lib, properties]) => {
        setCatalog(cat);
        setTemplatesBySlug(templates);
        const index = resolvePackageIndex(cat.places, slug);
        const matched = index >= 0 ? cat.places[index] : undefined;
        if (matched) {
          setPlace(matched);
          setPackageHref(packageEditHref(matched, index, "v1"));
        }
        setLabel(matched?.inquiryName || matched?.title || slug);
        const parsed = parseItineraryTemplate(templates[slug]);
        setTemplate(parsed);
        setLibrary(lib.items);
        setPropertyProfiles(properties);
        setSavedSnapshot(itineraryBuilderSnapshot(matched ?? null, parsed));
        setLastSavedAt(null);
        setLoaded(true);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [slug]);

  const isDirty =
    savedSnapshot !== null &&
    itineraryBuilderSnapshot(place, template) !== savedSnapshot;
  useBeforeUnloadWhenDirty(isDirty);
  useItinerarySaveShortcut(BUILDER_FORM_ID, loaded);

  const persistItinerary = useCallback(async () => {
    if (!slug) return;
    await saveAdminItinerary(slug, template);
    setSavedSnapshot(itineraryBuilderSnapshot(place, template));
    setLastSavedAt(new Date());
  }, [place, slug, template]);

  const { autosaveStatus } = useItineraryAutosave({
    enabled: loaded && isDirty && !saving && Boolean(slug),
    isDirty,
    onAutosave: persistItinerary,
  });

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!slug) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await persistItinerary();
      setMessage("Itinerary saved.");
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

  return (
    <AdminShell>
      <form
        id={BUILDER_FORM_ID}
        onSubmit={onSave}
        className="flex h-full min-h-0 flex-col overflow-hidden"
      >
        <ItineraryBuilderLayout
          formId={BUILDER_FORM_ID}
          backHref="/admin/itineraries"
          backLabel="All itineraries"
          title={label}
          subtitle={`Slug: ${slug}`}
          error={error}
          message={message}
          saving={saving}
          saveLabel="Save itinerary"
          isDirty={isDirty}
          lastSavedAt={lastSavedAt}
          status={place?.live !== false ? "live" : "draft"}
          autosaveStatus={autosaveStatus}
          leftPanel={
            <>
              <ItineraryBuilderTripPanel
                title={label}
                slug={slug}
                place={place}
                packageEditHref={packageHref}
              />
              <ItineraryTemplateClonePanel
                currentSlug={slug}
                options={cloneOptions}
                templatesBySlug={templatesBySlug}
                onApply={setTemplate}
              />
              <ItineraryPdfImportPanel
                destinationSlug={packageDestinationSlug}
                packageTitle={label}
                currentTemplate={template}
                onApply={(next) => {
                  setTemplate(next);
                  setMessage("Itinerary draft applied from PDF — review and save.");
                  setError("");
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
              title={label}
              template={template}
              library={scopedLibrary}
              heroImage={place?.image}
              durationLabel={place?.duration}
              packagePrice={place?.packagePrice}
              destinationSlug={packageDestinationSlug}
              propertyProfiles={propertyProfiles}
              selectedDayIndex={quickAddDay}
              onSelectedDayChange={setQuickAddDay}
              onQuickAdd={handleQuickAdd}
              onScrollToDay={scrollToDay}
            />
          }
        >
          <ItineraryDayEditor
            days={template.days}
            onChange={(days) => setTemplate((t) => ({ ...t, days }))}
            library={scopedLibrary}
            propertyProfiles={propertyProfiles}
            segments={template.segments}
            mediaSegment={`itineraries/${slug}`}
          />
        </ItineraryBuilderLayout>
      </form>
    </AdminShell>
  );
}

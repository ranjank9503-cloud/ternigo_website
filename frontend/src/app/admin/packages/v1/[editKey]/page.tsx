"use client";

import AdminShell from "@/components/admin/AdminShell";
import AdminImageUpload from "@/components/admin/AdminImageUpload";
import ItineraryDayEditor from "@/components/admin/ItineraryDayEditor";
import ItineraryTemplateMetaEditor from "@/components/admin/ItineraryTemplateMetaEditor";
import PackageEditorVersionBanner from "@/components/admin/PackageEditorVersionBanner";
import {
  fetchAdminCatalog,
  fetchAdminItineraries,
  fetchItineraryLibrary,
  saveAdminCatalog,
  saveAdminItinerary,
  type CatalogPlace,
  type ItineraryLibraryItem,
  type ItineraryTemplate,
  type RawCatalog,
} from "@/lib/adminApi";
import {
  packageEditHref,
  packageListHref,
  resolvePackageIndex,
} from "@/lib/adminPackageRoutes";
import { filterLibraryForDestination } from "@/lib/itineraryLibraryDestinations";
import { parseItineraryTemplate } from "@/lib/itineraryTemplate";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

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
  };
}

export default function AdminPackageEditV1Page() {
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
  });
  const [library, setLibrary] = useState<ItineraryLibraryItem[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const isNew = editKey === "new";

  const packageDestinationSlug = place.destinationSlug ?? place.slug;
  const scopedLibrary = useMemo(
    () => filterLibraryForDestination(library, packageDestinationSlug),
    [library, packageDestinationSlug],
  );

  useEffect(() => {
    Promise.all([fetchAdminCatalog(), fetchAdminItineraries(), fetchItineraryLibrary()])
      .then(([cat, templates, lib]) => {
        setCatalog(cat);
        setLibrary(lib.items);

        const index = resolvePackageIndex(cat.places, editKey);
        if (!isNew && index === -2) {
          setError("Package not found.");
          return;
        }

        setPlaceIndex(index);
        const current = index >= 0 ? cat.places[index] : emptyPlace();
        setPlace({ ...current, gallery: current.gallery ?? [] });
        const slug = current.slug.trim();
        setTemplate(
          slug
            ? parseItineraryTemplate(templates[slug])
            : { days: [], segments: [], route: [], tripIncludes: "", tripExcludes: "" },
        );
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [editKey, isNew]);

  const uploadSegment = `packages/${place.slug.trim() || "draft"}`;

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!catalog) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const places = [...catalog.places];
      if (isNew || placeIndex < 0) {
        places.push(place);
      } else {
        places[placeIndex] = place;
      }

      const saved = await saveAdminCatalog({ ...catalog, places });
      setCatalog(saved);

      const savedIndex = isNew || placeIndex < 0 ? saved.places.length - 1 : placeIndex;
      const savedPlace = saved.places[savedIndex];
      const savedSlug = savedPlace.slug.trim();

      if (savedSlug && template.days.length > 0) {
        await saveAdminItinerary(savedSlug, template);
      }

      setMessage("Package saved.");
      if (isNew && savedSlug) {
        router.replace(packageEditHref(savedPlace, savedIndex, "v1"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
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
        <Link href={packageListHref("v1")} className="mt-4 inline-block text-sky-800 hover:underline">
          ← Back to packages
        </Link>
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <PackageEditorVersionBanner version="v1" place={place} placeIndex={bannerIndex} />
      <form onSubmit={onSave} className="mx-auto max-w-4xl">
        <Link href={packageListHref("v1")} className="text-sm text-sky-800 hover:underline">
          ← All packages (v1)
        </Link>
        <h2 className="mt-2 text-2xl font-bold text-ocean">{title}</h2>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {message && <p className="mt-4 text-sm text-green-700">{message}</p>}

        <fieldset className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-end gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={place.live !== false}
                onChange={(e) =>
                  setPlace({
                    ...place,
                    live: e.target.checked,
                    ...(e.target.checked ? {} : { featured: false }),
                  })
                }
              />
              Live on website
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={place.featured}
                disabled={place.live === false}
                onChange={(e) => setPlace({ ...place, featured: e.target.checked })}
              />
              Show on home
            </label>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              Inquiry name *
              <input
                required
                value={place.inquiryName}
                onChange={(e) => setPlace({ ...place, inquiryName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              Slug
              <input
                value={place.slug}
                onChange={(e) => setPlace({ ...place, slug: e.target.value })}
                placeholder="auto from name if empty"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </label>
            <label className="block text-sm sm:col-span-2">
              Title
              <input
                value={place.title ?? ""}
                onChange={(e) => setPlace({ ...place, title: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              Region
              <input
                value={place.region ?? ""}
                onChange={(e) => setPlace({ ...place, region: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              Duration label
              <input
                value={place.duration ?? ""}
                onChange={(e) => setPlace({ ...place, duration: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              Package price (INR)
              <input
                type="number"
                min={0}
                step={1}
                value={place.packagePrice ?? ""}
                onChange={(e) =>
                  setPlace({
                    ...place,
                    packagePrice: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
                placeholder="Total base price shown to travelers"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </label>
            <label className="block text-sm sm:col-span-2">
              Highlights
              <textarea
                rows={3}
                value={place.highlights ?? ""}
                onChange={(e) => setPlace({ ...place, highlights: e.target.value })}
                placeholder="Short line shown on package cards"
                className="mt-1 w-full min-h-[4.5rem] resize-y rounded-lg border border-slate-200 px-3 py-2"
              />
            </label>
            <div className="sm:col-span-2 space-y-3">
              <AdminImageUpload
                label="Cover image"
                segment={uploadSegment}
                value={place.image ?? ""}
                onChange={(key) => setPlace({ ...place, image: key })}
                onClear={() => setPlace({ ...place, image: "" })}
              />
              <label className="block text-sm">
                Or image URL
                <input
                  value={place.image ?? ""}
                  onChange={(e) => setPlace({ ...place, image: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-3">
                <AdminImageUpload
                  label="Add gallery photo"
                  segment={`${uploadSegment}/gallery`}
                  value=""
                  onChange={(key) =>
                    setPlace({
                      ...place,
                      gallery: [...(place.gallery ?? []), key],
                    })
                  }
                  compact
                />
                {(place.gallery ?? []).length > 0 ? (
                  <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {(place.gallery ?? []).map((key, i) => (
                      <li key={`${key}-${i}`} className="space-y-1">
                        <AdminImageUpload
                          label={`Photo ${i + 1}`}
                          segment={`${uploadSegment}/gallery`}
                          value={key}
                          onChange={(newKey) => {
                            const gallery = [...(place.gallery ?? [])];
                            gallery[i] = newKey;
                            setPlace({ ...place, gallery });
                          }}
                          compact
                          onClear={() =>
                            setPlace({
                              ...place,
                              gallery: (place.gallery ?? []).filter((_, idx) => idx !== i),
                            })
                          }
                        />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
            <label className="block text-sm sm:col-span-2">
              Description
              <textarea
                rows={3}
                value={place.description ?? ""}
                onChange={(e) => setPlace({ ...place, description: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </label>
          </div>

          <ItineraryTemplateMetaEditor template={template} onChange={setTemplate} />
          <ItineraryDayEditor
            days={template.days}
            onChange={(days) => setTemplate((t) => ({ ...t, days }))}
            library={scopedLibrary}
            segments={template.segments}
            mediaSegment={`${uploadSegment}/itinerary`}
          />
        </fieldset>

        <button
          type="submit"
          disabled={saving}
          className="mt-6 rounded-lg bg-coral px-6 py-2.5 text-sm font-semibold text-white hover:bg-coral-hover disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save package"}
        </button>
      </form>
    </AdminShell>
  );
}

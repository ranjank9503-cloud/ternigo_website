"use client";

import {
  fetchAdminCatalog,
  fetchAdminItineraries,
  saveAdminCatalog,
  type RawCatalog,
} from "@/lib/adminApi";
import {
  packageEditHref,
  packageListHref,
  packageNewHref,
  type PackageEditorVersion,
} from "@/lib/adminPackageRoutes";
import PackageV2PdfCreatePanel from "@/components/admin/PackageV2PdfCreatePanel";
import ItineraryAiGeneratingModal from "@/components/admin/itinerary-builder/ItineraryAiGeneratingModal";
import { parseItineraryTemplate } from "@/lib/itineraryTemplate";
import Link from "next/link";
import { useEffect, useState } from "react";

type Props = {
  version: PackageEditorVersion;
};

export default function AdminPackagesList({ version }: Props) {
  const [catalog, setCatalog] = useState<RawCatalog | null>(null);
  const [dayCounts, setDayCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [savingOptions, setSavingOptions] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);

  const isV2 = version === "v2";
  const otherVersion = isV2 ? "v1" : "v2";
  const otherLabel = isV2 ? "Packages (v1)" : "Packages (v2)";

  function load() {
    return Promise.all([fetchAdminCatalog(), fetchAdminItineraries()]).then(([cat, templates]) => {
      setCatalog(cat);
      const counts: Record<string, number> = {};
      cat.places.forEach((place) => {
        const slug = place.slug.trim();
        if (slug) counts[slug] = parseItineraryTemplate(templates[slug]).days.length;
      });
      setDayCounts(counts);
    });
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  async function removePackage(index: number) {
    if (!catalog) return;
    const place = catalog.places[index];
    const label = place.inquiryName || place.slug || `package ${index + 1}`;
    if (!window.confirm(`Remove “${label}”? This cannot be undone.`)) return;

    setError("");
    setMessage("");
    try {
      const next: RawCatalog = {
        ...catalog,
        places: catalog.places.filter((_, i) => i !== index),
      };
      const saved = await saveAdminCatalog(next);
      setCatalog(saved);
      setMessage("Package removed.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove package.");
    }
  }

  async function saveFormOptions(e: React.FormEvent) {
    e.preventDefault();
    if (!catalog) return;
    setSavingOptions(true);
    setError("");
    setMessage("");
    try {
      const saved = await saveAdminCatalog(catalog);
      setCatalog(saved);
      setMessage("Form options saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSavingOptions(false);
    }
  }

  if (!catalog) {
    return <p className="text-slate-600">{error || "Loading packages…"}</p>;
  }

  return (
    <div className="mx-auto max-w-6xl">
      <ItineraryAiGeneratingModal
        open={pdfGenerating}
        title="Creating your trip with AI"
      />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-ocean">
            Packages {isV2 ? "(v2 builder)" : "(v1 classic)"}
          </h2>
          <p className="mt-1 text-slate-600">
            Packages on the homepage, inquiry form, and booking flow.
            {isV2
              ? " Three-column itinerary builder with live preview."
              : " Original single-page editor."}
          </p>
          <Link
            href={packageListHref(otherVersion)}
            className="mt-2 inline-block text-sm font-medium text-sky-800 hover:underline"
          >
            Switch to {otherLabel} →
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={packageNewHref(version)}
            className="rounded-lg bg-coral px-4 py-2 text-sm font-semibold text-white hover:bg-coral-hover"
          >
            + Add package
          </Link>
          {isV2 ? (
            <a
              href="#create-from-pdf"
              className="rounded-lg border border-violet-300 bg-violet-50 px-4 py-2 text-sm font-semibold text-violet-900 hover:bg-violet-100"
            >
              Create from PDF
            </a>
          ) : null}
        </div>
      </div>

      {isV2 && catalog ? (
        <div id="create-from-pdf">
          <PackageV2PdfCreatePanel
            catalog={catalog}
            onCatalogChange={setCatalog}
            onGeneratingChange={setPdfGenerating}
          />
        </div>
      ) : null}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {message && <p className="mt-4 text-sm text-green-700">{message}</p>}

      <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Slug</th>
              <th className="px-4 py-3 font-medium">Region</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Itinerary</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {catalog.places.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-slate-500">
                  No packages yet.{" "}
                  <Link href={packageNewHref(version)} className="text-sky-800 underline">
                    Add one
                  </Link>
                  .
                </td>
              </tr>
            )}
            {catalog.places.map((place, index) => {
              const slug = place.slug.trim();
              const days = slug ? dayCounts[slug] ?? 0 : 0;
              return (
                <tr key={`${slug}-${index}`} className="border-b border-slate-100">
                  <td className="px-4 py-3 font-medium text-ocean">
                    {place.inquiryName || "—"}
                    {place.title ? (
                      <span className="mt-0.5 block text-xs font-normal text-slate-500">
                        {place.title}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {slug || <span className="text-amber-700">not set</span>}
                  </td>
                  <td className="px-4 py-3">{place.region || "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-0.5 text-xs">
                      <span
                        className={
                          place.live !== false ? "font-medium text-emerald-700" : "text-slate-400"
                        }
                      >
                        {place.live !== false ? "Live" : "Unpublished"}
                      </span>
                      {place.live !== false && place.featured ? (
                        <span className="text-sky-800">On home</span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {days > 0 ? `${days} days` : <span className="text-slate-400">None</span>}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Link
                      href={packageEditHref(place, index, version)}
                      className="font-medium text-sky-800 hover:underline"
                    >
                      Edit
                    </Link>
                    {isV2 && days === 0 ? (
                      <Link
                        href={`${packageEditHref(place, index, version)}#pdf-import`}
                        className="ml-3 font-medium text-violet-800 hover:underline"
                      >
                        PDF
                      </Link>
                    ) : null}
                    <Link
                      href={packageEditHref(place, index, otherVersion)}
                      className="ml-3 text-xs text-slate-500 hover:text-sky-800 hover:underline"
                    >
                      {otherVersion}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removePackage(index)}
                      className="ml-3 text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {!isV2 ? (
        <form
          onSubmit={saveFormOptions}
          className="mt-10 rounded-xl border border-slate-200 bg-white p-4"
        >
          <h3 className="font-semibold text-ocean">Trip plan form options</h3>
          <p className="mt-1 text-sm text-slate-600">
            Travel styles and durations on the homepage form.
          </p>
          <label className="mt-4 block text-sm">
            Travel styles (one per line)
            <textarea
              rows={5}
              value={catalog.travelStyles.join("\n")}
              onChange={(e) =>
                setCatalog({
                  ...catalog,
                  travelStyles: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean),
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
            />
          </label>
          <label className="mt-3 block text-sm">
            Durations (one per line)
            <textarea
              rows={3}
              value={catalog.durations.join("\n")}
              onChange={(e) =>
                setCatalog({
                  ...catalog,
                  durations: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean),
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
            />
          </label>
          <button
            type="submit"
            disabled={savingOptions}
            className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-ocean hover:bg-slate-50 disabled:opacity-60"
          >
            {savingOptions ? "Saving…" : "Save form options"}
          </button>
        </form>
      ) : null}
    </div>
  );
}

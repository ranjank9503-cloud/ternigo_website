"use client";

import {
  fetchAdminDestinationProfiles,
  importItineraryFromPdf,
  type CatalogPlace,
  type RawCatalog,
} from "@/lib/adminApi";
import { packageEditHref } from "@/lib/adminPackageRoutes";
import { persistPackageV2 } from "@/lib/persistPackageV2";
import { applyPdfCatalogSuggestions } from "@/lib/pdfCatalogSuggestions";
import { suggestedPackageDuration } from "@/lib/packageCatalogMeta";
import { parseItineraryTemplate } from "@/lib/itineraryTemplate";
import { normalizeImportedItineraryLists } from "@/lib/tripIncludesBullets";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

type Props = {
  catalog: RawCatalog;
  onCatalogChange: (catalog: RawCatalog) => void;
  onGeneratingChange?: (generating: boolean) => void;
};

export default function PackageV2PdfCreatePanel({
  catalog,
  onCatalogChange,
  onGeneratingChange,
}: Props) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [inquiryName, setInquiryName] = useState("");
  const [destinationSlug, setDestinationSlug] = useState("");
  const [notes, setNotes] = useState("");
  const [destinations, setDestinations] = useState<{ slug: string; name: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAdminDestinationProfiles()
      .then((list) => setDestinations(list.map((d) => ({ slug: d.slug, name: d.name }))))
      .catch(() => setDestinations([]));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    const name = inquiryName.trim();
    if (!name) {
      setError("Package name is required.");
      return;
    }
    if (!file) {
      setError("Choose a PDF itinerary.");
      return;
    }

    flushSync(() => {
      setLoading(true);
      setError("");
      onGeneratingChange?.(true);
    });
    try {
      const result = await importItineraryFromPdf(file, {
        destinationSlug: destinationSlug.trim() || undefined,
        packageTitle: name,
        contextNotes: notes.trim() || undefined,
      });
      const template = normalizeImportedItineraryLists(parseItineraryTemplate(result.template));
      if (template.days.length === 0) {
        throw new Error("No days were generated from this PDF.");
      }

      const dayCount = template.days.length;
      const basePlace: CatalogPlace = {
        slug: "",
        inquiryName: name,
        title: name,
        featured: false,
        live: false,
        region: "",
        highlights: "",
        image: "",
        gallery: [],
        alt: "",
        description: template.tripIncludes?.trim() || "",
        packagePriceBasis: "couple",
        ...(destinationSlug.trim() ? { destinationSlug: destinationSlug.trim() } : {}),
        ...suggestedPackageDuration(dayCount),
      };
      const place = applyPdfCatalogSuggestions(basePlace, result.catalogSuggestions);

      const persisted = await persistPackageV2({
        catalog,
        placeIndex: -1,
        place,
        template,
        isNew: true,
      });
      onCatalogChange(persisted.catalog);
      router.push(packageEditHref(persisted.place, persisted.placeIndex, "v2"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create package from PDF.");
    } finally {
      setLoading(false);
      onGeneratingChange?.(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void handleCreate(e)}
      className="mt-6 rounded-xl border border-violet-200 bg-gradient-to-br from-violet-50 to-white p-5"
    >
      <h3 className="text-base font-semibold text-violet-950">Create package from PDF</h3>
      <p className="mt-1 text-sm text-violet-900/80">
        Upload a supplier itinerary — we create a draft package and open builder v2 with days
        pre-filled.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-800">
          Package name
          <input
            type="text"
            value={inquiryName}
            onChange={(e) => setInquiryName(e.target.value)}
            placeholder="e.g. Bali 7N Honeymoon"
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            required
          />
        </label>
        <label className="block text-sm font-medium text-slate-800">
          Destination (optional)
          <select
            value={destinationSlug}
            onChange={(e) => setDestinationSlug(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">— Not set —</option>
            {destinations.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="mt-3 block text-sm font-medium text-slate-800">
        PDF file
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,.pdf"
          className="mt-1 w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-violet-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
        />
      </label>

      <label className="mt-3 block text-sm font-medium text-slate-800">
        Notes for AI (optional)
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
          placeholder="Map hotels to our library, fix day count, etc."
        />
      </label>

      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}

      <button
        type="submit"
        disabled={loading}
        className="mt-4 rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
      >
        {loading ? "Generating & creating draft (up to 2 min)…" : "Upload PDF & create in builder"}
      </button>
    </form>
  );
}
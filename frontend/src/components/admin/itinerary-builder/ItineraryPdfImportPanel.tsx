"use client";

import type { ItineraryTemplate, PdfCatalogSuggestions } from "@/lib/adminApi";
import { importItineraryFromPdf, type ItineraryPdfImportResult } from "@/lib/adminApi";
import ItineraryAiGeneratingModal from "@/components/admin/itinerary-builder/ItineraryAiGeneratingModal";
import { parseItineraryTemplate } from "@/lib/itineraryTemplate";
import { normalizeImportedItineraryLists } from "@/lib/tripIncludesBullets";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

type Props = {
  destinationSlug?: string;
  packageTitle?: string;
  currentTemplate: ItineraryTemplate;
  onApply: (template: ItineraryTemplate) => void;
  /** When importing on an existing package, apply duration/price/highlights to catalog fields. */
  onCatalogSuggestions?: (
    suggestions: PdfCatalogSuggestions | null | undefined,
  ) => void;
};

function mergeTemplates(
  current: ItineraryTemplate,
  imported: ItineraryTemplate,
): ItineraryTemplate {
  const base = parseItineraryTemplate(current);
  const next = parseItineraryTemplate(imported);

  const segmentIds = new Set((base.segments ?? []).map((s) => s.id));
  const mergedSegments = [...(base.segments ?? [])];
  for (const seg of next.segments ?? []) {
    if (!segmentIds.has(seg.id)) {
      mergedSegments.push(seg);
      segmentIds.add(seg.id);
    }
  }

  return {
    days: [...base.days, ...next.days],
    segments: mergedSegments,
    route: (base.route?.length ? base.route : next.route) ?? [],
    tripIncludes: base.tripIncludes?.trim()
      ? base.tripIncludes
      : normalizeImportedItineraryLists({ tripIncludes: next.tripIncludes }).tripIncludes ?? "",
    tripExcludes: base.tripExcludes?.trim()
      ? base.tripExcludes
      : normalizeImportedItineraryLists({ tripExcludes: next.tripExcludes }).tripExcludes ?? "",
    tripNotes: base.tripNotes?.trim() ? base.tripNotes : next.tripNotes ?? "",
  };
}

export default function ItineraryPdfImportPanel({
  destinationSlug,
  packageTitle,
  currentTemplate,
  onApply,
  onCatalogSuggestions,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [notes, setNotes] = useState("");
  const [mode, setMode] = useState<"replace" | "merge">("replace");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<ItineraryPdfImportResult | null>(null);

  async function handleImport() {
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setError("Choose a PDF first.");
      return;
    }
    flushSync(() => {
      setLoading(true);
      setError("");
      setPreview(null);
    });
    try {
      const result = await importItineraryFromPdf(file, {
        destinationSlug,
        packageTitle,
        contextNotes: notes.trim() || undefined,
      });
      setPreview({
        ...result,
        template: normalizeImportedItineraryLists(parseItineraryTemplate(result.template)),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setLoading(false);
    }
  }

  function applyImported() {
    if (!preview?.template) return;
    const parsed = parseItineraryTemplate(preview.template);
    if (mode === "merge") {
      onApply(mergeTemplates(currentTemplate, parsed));
    } else {
      onApply(parsed);
    }
    onCatalogSuggestions?.(preview.catalogSuggestions);
    setPreview(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <>
      <ItineraryAiGeneratingModal open={loading} title="Generating itinerary with AI" />
      <section id="pdf-import" className="rounded-xl border border-violet-200 bg-violet-50/60 p-4">
      <h3 className="text-sm font-semibold text-violet-950">Import from PDF</h3>
      <p className="mt-1 text-xs text-violet-900/80">
        Upload a supplier day plan. AI fills builder v2 days, segments, and inclusions — review
        before saving.
      </p>

      <label className="mt-3 block text-xs font-medium text-violet-950">
        PDF file
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="mt-1 block w-full text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-violet-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
        />
      </label>

      <label className="mt-3 block text-xs font-medium text-violet-950">
        Notes for AI (optional)
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="e.g. Map Day 3 hotel to our Phuket library property"
          className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-2 py-1.5 text-xs text-slate-800"
        />
      </label>

      <fieldset className="mt-3">
        <legend className="text-xs font-medium text-violet-950">Apply as</legend>
        <div className="mt-1 flex flex-col gap-1 text-xs text-violet-950">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="pdf-import-mode"
              checked={mode === "replace"}
              onChange={() => setMode("replace")}
            />
            Replace current itinerary
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="pdf-import-mode"
              checked={mode === "merge"}
              onChange={() => setMode("merge")}
            />
            Merge (append days)
          </label>
        </div>
      </fieldset>

      {error ? <p className="mt-2 text-xs text-red-700">{error}</p> : null}

      <button
        type="button"
        disabled={loading}
        onClick={() => void handleImport()}
        className="mt-3 w-full rounded-lg bg-violet-700 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-60"
      >
        {loading ? "Reading PDF & generating (up to 2 min)…" : "Generate itinerary draft"}
      </button>

      {preview ? (
        <div className="mt-3 rounded-lg border border-emerald-200 bg-white p-3 text-xs text-slate-700">
          <p className="font-semibold text-emerald-900">Draft ready</p>
          <ul className="mt-1 list-inside list-disc">
            <li>{preview.template.days.length} day(s)</li>
            <li>{preview.template.segments?.length ?? 0} segment(s)</li>
            {preview.extraction?.pageCount ? (
              <li>{preview.extraction.pageCount} PDF page(s) read</li>
            ) : null}
            {preview.meta?.anchors?.hotelTableCaptured ? (
              <li>Hotel tier table added to trip notes</li>
            ) : null}
            {preview.meta?.anchors?.originCity ? (
              <li>
                Origin: {preview.meta.anchors.originCity}
                {preview.meta.anchors.airline ? ` · ${preview.meta.anchors.airline}` : ""}
              </li>
            ) : null}
            {preview.catalogSuggestions?.packagePrice ? (
              <li>
                Suggested price: ₹{preview.catalogSuggestions.packagePrice.toLocaleString("en-IN")}
                {preview.catalogSuggestions.packagePriceBasis
                  ? ` (${preview.catalogSuggestions.packagePriceBasis})`
                  : ""}
              </li>
            ) : null}
            {preview.catalogSuggestions?.duration ? (
              <li>Duration: {preview.catalogSuggestions.duration}</li>
            ) : null}
          </ul>
          <button
            type="button"
            onClick={applyImported}
            className="mt-2 w-full rounded-lg bg-forest px-3 py-2 text-xs font-semibold text-white hover:bg-forest-light"
          >
            Apply to builder
          </button>
        </div>
      ) : null}
    </section>
    </>
  );
}
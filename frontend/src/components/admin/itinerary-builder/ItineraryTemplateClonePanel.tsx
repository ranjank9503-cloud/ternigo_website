"use client";

import type { ItineraryTemplate } from "@/lib/adminApi";
import { cloneItineraryTemplate } from "@/lib/itineraryTemplateClone";
import type { ItineraryCloneOption } from "@/lib/itineraryCloneOptions";
import { parseItineraryTemplate } from "@/lib/itineraryTemplate";
import { useMemo, useState } from "react";

type Props = {
  currentSlug?: string;
  options: ItineraryCloneOption[];
  templatesBySlug: Record<string, ItineraryTemplate | ItineraryTemplate["days"] | undefined>;
  onApply: (template: ItineraryTemplate) => void;
};

export default function ItineraryTemplateClonePanel({
  currentSlug,
  options,
  templatesBySlug,
  onApply,
}: Props) {
  const [sourceSlug, setSourceSlug] = useState("");
  const [includeMeta, setIncludeMeta] = useState(true);

  const choices = useMemo(
    () =>
      options
        .filter((opt) => opt.slug !== currentSlug)
        .sort((a, b) => a.label.localeCompare(b.label)),
    [options, currentSlug],
  );

  function handleApply() {
    if (!sourceSlug) return;
    const raw = templatesBySlug[sourceSlug];
    const parsed = parseItineraryTemplate(raw as Parameters<typeof parseItineraryTemplate>[0]);
    if (parsed.days.length === 0) {
      window.alert("That package has no itinerary days to copy.");
      return;
    }
    const replace = window.confirm(
      `Replace this itinerary with ${parsed.days.length} day(s) from “${choices.find((c) => c.slug === sourceSlug)?.label ?? sourceSlug}”? Current days will be overwritten.`,
    );
    if (!replace) return;

    const cloned = cloneItineraryTemplate(parsed);
    if (!includeMeta) {
      onApply({ ...cloned, segments: [], route: [], tripIncludes: "", tripExcludes: "" });
    } else {
      onApply(cloned);
    }
  }

  if (choices.length === 0) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Clone from template
      </p>
      <p className="mt-1 text-[11px] text-slate-500">
        Copy day-by-day plan from another package.
      </p>
      <label className="mt-3 block text-xs text-slate-600">
        Source package
        <select
          value={sourceSlug}
          onChange={(e) => setSourceSlug(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm text-ocean"
        >
          <option value="">Select…</option>
          {choices.map((opt) => (
            <option key={opt.slug} value={opt.slug}>
              {opt.label} ({opt.dayCount}d)
            </option>
          ))}
        </select>
      </label>
      <label className="mt-3 flex items-center gap-2 text-xs text-slate-600">
        <input
          type="checkbox"
          checked={includeMeta}
          onChange={(e) => setIncludeMeta(e.target.checked)}
        />
        Include location blocks, route &amp; trip includes
      </label>
      <button
        type="button"
        disabled={!sourceSlug}
        onClick={handleApply}
        className="mt-3 w-full rounded-lg border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-ocean hover:bg-white disabled:opacity-40"
      >
        Replace itinerary from template
      </button>
    </div>
  );
}

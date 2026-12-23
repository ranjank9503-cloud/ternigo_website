"use client";

import AdminShell from "@/components/admin/AdminShell";
import ItineraryPdfImportPanel from "@/components/admin/itinerary-builder/ItineraryPdfImportPanel";
import type { ItineraryTemplate } from "@/lib/adminApi";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";

const emptyTemplate = (): ItineraryTemplate => ({
  days: [],
  segments: [],
  route: [],
  tripIncludes: "",
  tripExcludes: "",
  tripNotes: "",
});

function AdminItineraryPdfImportContent() {
  const params = useSearchParams();
  const slug = String(params.get("slug") ?? "").trim();
  const [draft, setDraft] = useState<ItineraryTemplate>(emptyTemplate());

  const editHref = useMemo(
    () => (slug ? `/admin/itineraries/${encodeURIComponent(slug)}` : "/admin/packages/v2/new"),
    [slug],
  );

  return (
    <AdminShell>
      <div className="mx-auto max-w-lg">
        <Link href="/admin/itineraries" className="text-sm font-medium text-sky-800 hover:underline">
          ← All itineraries
        </Link>
        <h2 className="mt-4 font-display text-2xl font-semibold text-ocean">PDF → itinerary</h2>
        <p className="mt-1 text-sm text-slate-600">
          Generate a builder v2 draft from a supplier PDF. Preview here, then open a package or
          itinerary editor to paste (or use import directly in the builder sidebar).
        </p>

        <RouteHint slug={slug} editHref={editHref} draft={draft} />

        <h3 className="mt-8 text-sm font-semibold text-slate-800">Try import</h3>
        <ItineraryPdfImportPanel
          destinationSlug={slug || undefined}
          currentTemplate={draft}
          onApply={(next) => setDraft(next)}
        />
      </div>
    </AdminShell>
  );
}

function RouteHint({
  slug,
  editHref,
  draft,
}: {
  slug: string;
  editHref: string;
  draft: ItineraryTemplate;
}) {
  const hasDays = draft.days.length > 0;
  return (
    <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
      {slug ? (
        <p>
          Target slug: <span className="font-mono text-xs">{slug}</span>
        </p>
      ) : (
        <p>No slug in URL — import is available inside any package (builder v2) sidebar.</p>
      )}
      <p className="mt-2 text-xs text-slate-500">
        Tip: open{" "}
        <Link href={editHref} className="text-sky-800 underline">
          the builder
        </Link>{" "}
        and use the same PDF panel there to apply and save in one flow.
      </p>
      {hasDays ? (
        <p className="mt-2 text-emerald-800">
          Preview loaded: {draft.days.length} day(s). Copy structure in the builder or save from the
          itinerary editor for slug «{slug || "…"}».
        </p>
      ) : null}
    </div>
  );
}

export default function AdminItineraryPdfImportPage() {
  return (
    <Suspense
      fallback={
        <AdminShell>
          <p className="mx-auto max-w-lg text-slate-500">Loading…</p>
        </AdminShell>
      }
    >
      <AdminItineraryPdfImportContent />
    </Suspense>
  );
}
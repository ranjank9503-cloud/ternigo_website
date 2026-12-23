"use client";

import AdminShell from "@/components/admin/AdminShell";
import LibraryItemEditorForm from "@/components/admin/LibraryItemEditorForm";
import {
  fetchAdminDestinationProfiles,
  fetchItineraryLibrary,
  saveItineraryLibrary,
  type ItineraryLibraryItem,
} from "@/lib/adminApi";
import { defaultActivityLibraryDetails, mergeActivityLibraryDetails } from "@/lib/activityLibrary";
import { patchLibraryItem } from "@/lib/libraryItemPatch";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

const UNASSIGNED_DESTINATION_KEY = "__unassigned__";

function emptyItem(destinationSlug?: string): ItineraryLibraryItem {
  const item: ItineraryLibraryItem = {
    id: "",
    type: "activity",
    name: "",
    description: "",
    location: "",
    defaultTime: "Morning",
    inclusion: "included",
    activityDetails: defaultActivityLibraryDetails(),
  };
  if (destinationSlug && destinationSlug !== UNASSIGNED_DESTINATION_KEY) {
    item.destinationSlug = destinationSlug;
    item.activityDetails = mergeActivityLibraryDetails({
      ...item.activityDetails,
      destinationSlug,
    });
  }
  return item;
}

function AdminLibraryEditPageContent() {
  const params = useParams();
  const editKey = String(params.editKey ?? "");
  const searchParams = useSearchParams();
  const router = useRouter();
  const isNew = editKey === "new";
  const returnDest = searchParams.get("dest") ?? "";

  const [allItems, setAllItems] = useState<ItineraryLibraryItem[]>([]);
  const [itemIndex, setItemIndex] = useState<number | null>(null);
  const [draft, setDraft] = useState<ItineraryLibraryItem | null>(null);
  const [destinations, setDestinations] = useState<Awaited<ReturnType<typeof fetchAdminDestinationProfiles>>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const backHref = useMemo(() => {
    const q = returnDest ? `?dest=${encodeURIComponent(returnDest)}` : "";
    return `/admin/library${q}`;
  }, [returnDest]);

  useEffect(() => {
    Promise.all([fetchItineraryLibrary(), fetchAdminDestinationProfiles()])
      .then(([library, dests]) => {
        setDestinations(dests);
        setAllItems(library.items);

        if (isNew) {
          const dest =
            searchParams.get("destination") && searchParams.get("destination") !== UNASSIGNED_DESTINATION_KEY
              ? String(searchParams.get("destination"))
              : undefined;
          setDraft(emptyItem(dest));
          setItemIndex(null);
          return;
        }

        if (editKey.startsWith("idx-")) {
          const index = Number(editKey.slice(4));
          if (!Number.isFinite(index) || index < 0 || index >= library.items.length) {
            setError("Library item not found.");
            return;
          }
          setItemIndex(index);
          setDraft({ ...library.items[index] });
          return;
        }

        const index = library.items.findIndex((i) => i.id === editKey);
        if (index < 0) {
          setError("Library item not found.");
          return;
        }
        setItemIndex(index);
        setDraft({ ...library.items[index] });
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."))
      .finally(() => setLoading(false));
  }, [editKey, isNew, searchParams]);

  function updateDraft(patch: Partial<ItineraryLibraryItem>) {
    setDraft((prev) => (prev ? patchLibraryItem(prev, patch) : prev));
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    setError("");
    try {
      const nextItems = [...allItems];
      if (isNew || itemIndex === null) {
        nextItems.push(draft);
      } else {
        nextItems[itemIndex] = draft;
      }
      const saved = await saveItineraryLibrary({ items: nextItems });
      const savedItem = isNew || itemIndex === null
        ? saved.items[saved.items.length - 1]
        : saved.items[itemIndex];
      const dest =
        savedItem?.destinationSlug ??
        savedItem?.activityDetails?.destinationSlug ??
        returnDest;
      router.push(dest ? `/admin/library?dest=${encodeURIComponent(dest)}` : "/admin/library");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  const uploadKey = draft?.id || (itemIndex !== null ? `item-${itemIndex + 1}` : "new-item");

  return (
    <AdminShell>
      <div className="mx-auto max-w-3xl">
        <Link href={backHref} className="text-sm font-medium text-sky-800 hover:underline">
          ← Back to itinerary library
        </Link>
        <h2 className="mt-4 text-2xl font-bold text-ocean">
          {isNew ? "Add library item" : `Edit: ${draft?.name || "Library item"}`}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Changes are saved to the shared library used in package itinerary builders.
        </p>

        {loading ? (
          <p className="mt-8 text-slate-500">Loading…</p>
        ) : error && !draft ? (
          <p className="mt-8 text-sm text-red-600">{error}</p>
        ) : draft ? (
          <form onSubmit={onSave} className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}
            <LibraryItemEditorForm
              item={draft}
              destinations={destinations}
              uploadKey={uploadKey}
              onChange={updateDraft}
            />
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-coral px-6 py-2.5 text-sm font-semibold text-white hover:bg-coral-hover disabled:opacity-60"
              >
                {saving ? "Saving…" : "Save item"}
              </button>
              <Link
                href={backHref}
                className="rounded-lg border border-slate-200 px-6 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </Link>
            </div>
          </form>
        ) : null}
      </div>
    </AdminShell>
  );
}

export default function AdminLibraryEditPage() {
  return (
    <Suspense
      fallback={
        <AdminShell>
          <p className="mx-auto max-w-3xl text-slate-500">Loading…</p>
        </AdminShell>
      }
    >
      <AdminLibraryEditPageContent />
    </Suspense>
  );
}

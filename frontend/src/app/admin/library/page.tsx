"use client";

import AdminConfirmDialog from "@/components/admin/AdminConfirmDialog";
import AdminShell from "@/components/admin/AdminShell";
import {
  fetchAdminDestinationProfiles,
  fetchItineraryLibrary,
  saveItineraryLibrary,
  type DestinationProfile,
  type ItineraryLibraryItem,
} from "@/lib/adminApi";
import {
  countHotelsAndActivities,
  groupLibraryItemsByDestination,
  type GroupedLibraryEntry,
} from "@/lib/itineraryLibraryDestinations";
import {
  LIBRARY_TYPE_LABELS,
  inclusionLabel,
  mealTypeLabel,
  supportsInclusion,
  supportsMealType,
} from "@/lib/itineraryMeta";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

const UNASSIGNED_DESTINATION_KEY = "__unassigned__";

function AdminLibraryPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [items, setItems] = useState<ItineraryLibraryItem[]>([]);
  const [destinations, setDestinations] = useState<DestinationProfile[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedDestinationKey, setSelectedDestinationKey] = useState("");
  const [removeConfirm, setRemoveConfirm] = useState<{
    index: number;
    name: string;
  } | null>(null);

  const { sections, unassigned } = useMemo(
    () => groupLibraryItemsByDestination(items, destinations),
    [items, destinations],
  );

  const activeEntries: GroupedLibraryEntry[] = useMemo(() => {
    if (selectedDestinationKey === UNASSIGNED_DESTINATION_KEY) return unassigned;
    const section = sections.find((s) => s.slug === selectedDestinationKey);
    return section?.items ?? [];
  }, [sections, unassigned, selectedDestinationKey]);

  useEffect(() => {
    Promise.all([fetchItineraryLibrary(), fetchAdminDestinationProfiles()])
      .then(([library, dests]) => {
        setItems(library.items);
        setDestinations(dests);
        const grouped = groupLibraryItemsByDestination(library.items, dests);
        const fromUrl = searchParams.get("dest");
        if (fromUrl && (fromUrl === UNASSIGNED_DESTINATION_KEY || dests.some((d) => d.slug === fromUrl))) {
          setSelectedDestinationKey(fromUrl);
          return;
        }
        const firstWithItems = grouped.sections.find((s) => s.items.length > 0);
        setSelectedDestinationKey(
          firstWithItems?.slug ?? dests[0]?.slug ?? UNASSIGNED_DESTINATION_KEY,
        );
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [searchParams]);

  function editHref(item: ItineraryLibraryItem, index: number) {
    const key = encodeURIComponent(item.id || `idx-${index}`);
    const dest = encodeURIComponent(selectedDestinationKey);
    return `/admin/library/${key}?dest=${dest}`;
  }

  function addItem() {
    const dest = selectedDestinationKey !== UNASSIGNED_DESTINATION_KEY ? selectedDestinationKey : "";
    const params = new URLSearchParams();
    if (dest) params.set("destination", dest);
    params.set("dest", selectedDestinationKey);
    router.push(`/admin/library/new?${params.toString()}`);
  }

  function confirmRemoveItem(index: number, name: string) {
    setRemoveConfirm({ index, name: name || "Untitled" });
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
    setRemoveConfirm(null);
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const saved = await saveItineraryLibrary({ items });
      setItems(saved.items);
      setMessage("Library saved. Items are available when building package itineraries.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell>
      <form onSubmit={onSave} className="mx-auto max-w-5xl">
        <h2 className="text-2xl font-bold text-ocean">Itinerary library</h2>
        <p className="mt-1 text-slate-600">
          Organize reusable stays, activities, meals, and transport under each destination. Pick
          from this library when building package itineraries.
        </p>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        {message && <p className="mt-4 text-sm text-green-700">{message}</p>}

        {destinations.length > 0 ? (
          <div className="mt-8">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Destinations
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {sections.map((section) => {
                const counts = countHotelsAndActivities(section.items);
                const active = selectedDestinationKey === section.slug;
                return (
                  <button
                    key={section.slug}
                    type="button"
                    onClick={() => setSelectedDestinationKey(section.slug)}
                    className={`rounded-xl border px-3 py-2 text-left text-sm transition ${
                      active
                        ? "border-sky-400 bg-sky-50 text-sky-950 shadow-sm"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    <span className="font-semibold">{section.name}</span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {counts.total} items
                      {counts.hotels || counts.activities
                        ? ` · ${counts.hotels} hotels · ${counts.activities} activities`
                        : ""}
                    </span>
                  </button>
                );
              })}
              {unassigned.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSelectedDestinationKey(UNASSIGNED_DESTINATION_KEY)}
                  className={`rounded-xl border px-3 py-2 text-left text-sm transition ${
                    selectedDestinationKey === UNASSIGNED_DESTINATION_KEY
                      ? "border-amber-400 bg-amber-50 text-amber-950 shadow-sm"
                      : "border-dashed border-slate-300 bg-white text-slate-600 hover:border-slate-400"
                  }`}
                >
                  <span className="font-semibold">Unassigned</span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    {unassigned.length} items — assign a destination when editing
                  </span>
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="mt-6 text-sm text-amber-800">
            Add destinations under Admin → Destinations to organize the library.
          </p>
        )}

        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {activeEntries.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              {selectedDestinationKey === UNASSIGNED_DESTINATION_KEY
                ? "No unassigned items."
                : "No library items for this destination yet. Add one below."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Package</th>
                    <th className="px-4 py-3">Meal</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeEntries.map(({ item, index }) => (
                    <tr key={item.id || `row-${index}`} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-medium text-ocean">
                        {item.name || <span className="text-slate-400 italic">Untitled</span>}
                        {item.syncedFromProperty ? (
                          <span className="ml-2 inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
                            Hotel CMS
                          </span>
                        ) : null}
                        {item.location ? (
                          <span className="mt-0.5 block text-xs font-normal text-slate-500">
                            {item.location}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {LIBRARY_TYPE_LABELS[item.type]}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {supportsInclusion(item.type) ? inclusionLabel(item.inclusion) : "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {supportsMealType(item.type) ? mealTypeLabel(item.mealType) : "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {item.inclusion === "optional" && item.price
                          ? `₹${item.price.toLocaleString("en-IN")}`
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{item.defaultTime || "—"}</td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={editHref(item, index)}
                          className="text-sky-700 hover:underline"
                        >
                          Edit
                        </Link>
                        <span className="mx-2 text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={() => confirmRemoveItem(index, item.name)}
                          className="text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={addItem}
          className="mt-4 rounded-lg border border-dashed border-slate-300 px-4 py-2 text-sm text-slate-600 hover:bg-white"
        >
          + Add item
          {selectedDestinationKey !== UNASSIGNED_DESTINATION_KEY
            ? ` in ${destinations.find((d) => d.slug === selectedDestinationKey)?.name ?? "destination"}`
            : ""}
        </button>

        <button
          type="submit"
          disabled={saving}
          className="mt-6 rounded-lg bg-coral px-6 py-2.5 text-sm font-semibold text-white hover:bg-coral-hover disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save library"}
        </button>
      </form>

      <AdminConfirmDialog
        open={removeConfirm !== null}
        title="Remove library item?"
        message={
          removeConfirm
            ? `Remove “${removeConfirm.name}” from the itinerary library? Save the library to persist this change.`
            : ""
        }
        confirmLabel="Remove"
        onCancel={() => setRemoveConfirm(null)}
        onConfirm={() => {
          if (removeConfirm) removeItem(removeConfirm.index);
        }}
      />
    </AdminShell>
  );
}

export default function AdminLibraryPage() {
  return (
    <Suspense
      fallback={
        <AdminShell>
          <p className="mx-auto max-w-5xl text-slate-500">Loading library…</p>
        </AdminShell>
      }
    >
      <AdminLibraryPageContent />
    </Suspense>
  );
}

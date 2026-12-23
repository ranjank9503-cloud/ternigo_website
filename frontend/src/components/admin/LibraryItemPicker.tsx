"use client";

import type { ItineraryLibraryItem } from "@/lib/adminApi";
import { LIBRARY_TYPE_LABELS } from "@/lib/itineraryMeta";
import { mediaSrc } from "@/lib/media";
import Link from "next/link";
import { useMemo, useState } from "react";

type Props = {
  items: ItineraryLibraryItem[];
  onPick: (item: ItineraryLibraryItem) => void;
  label?: string;
  placeholder?: string;
  /** When set, empty state mentions this destination (library is filtered per trip). */
  destinationSlug?: string;
};

export default function LibraryItemPicker({
  items,
  onPick,
  label = "From library",
  placeholder = "Search library…",
  destinationSlug,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.location?.toLowerCase().includes(q) ?? false) ||
        LIBRARY_TYPE_LABELS[item.type].toLowerCase().includes(q),
    );
  }, [items, query]);

  if (items.length === 0) {
    const destHint = destinationSlug?.trim()
      ? ` for “${destinationSlug.replace(/-/g, " ")}”`
      : "";
    return (
      <p className="max-w-md text-xs leading-relaxed text-amber-900">
        No itinerary library items{destHint} to pick from. Add hotels and activities in{" "}
        <Link href="/admin/library" className="font-semibold text-ocean underline-offset-2 hover:underline">
          Itinerary library
        </Link>
        {destinationSlug?.trim() ? (
          <>
            {" "}
            (set each item&apos;s destination to match this trip, or use custom stay / add-on above).
          </>
        ) : (
          "."
        )}{" "}
        You can still use the custom buttons on this row.
      </p>
    );
  }

  return (
    <div className="relative inline-block min-w-[12rem] flex-1 sm:max-w-md">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs text-slate-700 shadow-sm hover:border-sky-300"
      >
        <span>{label}</span>
        <span className="text-slate-400">{open ? "▴" : "▾"}</span>
      </button>
      {open ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            aria-label="Close library picker"
            onClick={() => setOpen(false)}
          />
          <div className="absolute left-0 right-0 z-50 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="border-b border-slate-100 p-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={placeholder}
                className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                autoFocus
              />
            </div>
            <ul className="max-h-56 overflow-y-auto p-1">
              {filtered.map((item) => {
                const thumb = mediaSrc(item.imageUrl);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onPick(item);
                        setOpen(false);
                        setQuery("");
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-slate-50"
                    >
                      {thumb ? (
                        <div
                          className="h-9 w-9 shrink-0 rounded-md bg-cover bg-center"
                          style={{ backgroundImage: `url(${thumb})` }}
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[9px] font-semibold text-slate-500">
                          {LIBRARY_TYPE_LABELS[item.type].slice(0, 3)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-ocean">{item.name}</p>
                        <p className="truncate text-[10px] text-slate-500">
                          {LIBRARY_TYPE_LABELS[item.type]}
                          {item.location ? ` · ${item.location}` : ""}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
              {filtered.length === 0 ? (
                <li className="px-2 py-3 text-center text-xs text-slate-400">No matches.</li>
              ) : null}
            </ul>
          </div>
        </>
      ) : null}
    </div>
  );
}

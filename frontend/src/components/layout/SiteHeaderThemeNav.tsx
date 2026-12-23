"use client";

import { EMPTY_SITE_CATALOG, fetchCatalog } from "@/lib/api";
import { themePackagesHref } from "@/lib/travelThemes";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export default function SiteHeaderThemeNav() {
  const [travelStyles, setTravelStyles] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchCatalog()
      .then((catalog) => setTravelStyles(catalog.travelStyles ?? []))
      .catch(() => setTravelStyles(EMPTY_SITE_CATALOG.travelStyles));
  }, []);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!travelStyles.length) return null;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-1 transition-colors hover:text-coral"
        aria-expanded={open}
        aria-haspopup="true"
      >
        Travel styles
        <span className="text-[10px] text-slate-400" aria-hidden>▾</span>
      </button>
      {open ? (
        <div
          className="absolute top-full left-0 z-50 mt-2 min-w-[15rem] rounded-xl border border-slate-200 bg-white py-2 shadow-lg"
          role="menu"
        >
          {travelStyles.map((theme) => (
            <Link
              key={theme}
              href={themePackagesHref(theme)}
              role="menuitem"
              className="block px-4 py-2.5 text-sm text-slate-700 transition-colors hover:bg-arctic hover:text-coral"
              onClick={() => setOpen(false)}
            >
              {theme}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

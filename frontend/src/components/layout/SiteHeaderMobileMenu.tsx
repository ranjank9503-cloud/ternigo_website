"use client";

import { EMPTY_SITE_CATALOG, fetchCatalog } from "@/lib/api";
import { themePackagesHref } from "@/lib/travelThemes";
import Link from "next/link";
import { useEffect, useState } from "react";

const PRIMARY_LINKS = [
  { href: "/destinations", label: "Destinations" },
  { href: "/packages", label: "Packages" },
  { href: "/#why-ternigo", label: "Why Ternigo" },
  { href: "/#testimonials", label: "Stories" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/#manifesto", label: "Our Story" },
] as const;

export default function SiteHeaderMobileMenu() {
  const [open, setOpen] = useState(false);
  const [travelStyles, setTravelStyles] = useState<string[]>([]);

  useEffect(() => {
    fetchCatalog()
      .then((catalog) => setTravelStyles(catalog.travelStyles ?? []))
      .catch(() => setTravelStyles(EMPTY_SITE_CATALOG.travelStyles));
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function close() {
    setOpen(false);
  }

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex shrink-0 rounded-full border border-slate-200/80 bg-white p-2 text-slate-700 shadow-sm transition-colors hover:border-coral/40 hover:text-coral"
        aria-expanded={open}
        aria-controls="site-mobile-nav"
        aria-label={open ? "Close menu" : "Open menu"}
      >
        {open ? (
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
            <path strokeWidth="2" strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : (
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
            <path strokeWidth="2" strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        )}
      </button>

      {open ? (
        <>
          <button
            type="button"
            className="fixed inset-0 top-20 z-40 bg-slate-900/40 backdrop-blur-[2px]"
            aria-label="Close menu"
            onClick={close}
          />
          <nav
            id="site-mobile-nav"
            className="fixed top-20 right-0 left-0 z-50 max-h-[calc(100dvh-5rem)] overflow-y-auto border-b border-slate-200 bg-white shadow-lg"
          >
            <ul className="px-4 py-3">
              {PRIMARY_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={close}
                    className="block border-b border-slate-100 py-3.5 text-base font-medium text-slate-800 transition-colors hover:text-coral"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>

            {travelStyles.length > 0 ? (
              <div className="border-t border-slate-100 px-4 py-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Travel styles</p>
                <ul className="mt-2">
                  {travelStyles.map((theme) => (
                    <li key={theme}>
                      <Link
                        href={themePackagesHref(theme)}
                        onClick={close}
                        className="block py-2.5 text-sm font-medium text-slate-700 transition-colors hover:text-coral"
                      >
                        {theme}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </nav>
        </>
      ) : null}
    </div>
  );
}

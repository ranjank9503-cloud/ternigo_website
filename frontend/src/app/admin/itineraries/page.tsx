"use client";

import AdminShell from "@/components/admin/AdminShell";
import { fetchAdminCatalog, fetchAdminItineraries } from "@/lib/adminApi";
import { parseItineraryTemplate } from "@/lib/itineraryTemplate";
import Link from "next/link";
import { useEffect, useState } from "react";

type ItineraryRow = {
  slug: string;
  label: string;
  dayCount: number;
  hasPackage: boolean;
};

export default function AdminItinerariesListPage() {
  const [rows, setRows] = useState<ItineraryRow[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([fetchAdminCatalog(), fetchAdminItineraries()])
      .then(([catalog, templates]) => {
        const nameBySlug = new Map(
          catalog.places.map((p) => [p.slug.trim(), p.inquiryName || p.title || p.slug]),
        );
        const slugs = [
          ...new Set([
            ...catalog.places.map((p) => p.slug.trim()).filter(Boolean),
            ...Object.keys(templates),
          ]),
        ].sort();

        setRows(
          slugs.map((slug) => ({
            slug,
            label: nameBySlug.get(slug) ?? slug,
            dayCount: parseItineraryTemplate(templates[slug]).days.length,
            hasPackage: nameBySlug.has(slug),
          })),
        );
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  return (
    <AdminShell>
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-ocean">Itineraries</h2>
            <p className="mt-1 text-slate-600">
              Day-by-day templates per package. Edit a package to change its default itinerary, or
              edit here by slug.
            </p>
          </div>
          <Link
            href="/admin/itineraries/import"
            className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-sm font-semibold text-violet-900 hover:bg-violet-100"
          >
            Import from PDF
          </Link>
        </div>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

        <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Package</th>
                <th className="px-4 py-3 font-medium">Slug</th>
                <th className="px-4 py-3 font-medium">Package</th>
                <th className="px-4 py-3 font-medium">Days</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-slate-500">
                    No itinerary templates yet. Add a package and define days under{" "}
                    <Link href="/admin/packages" className="text-sky-800 underline">Packages</Link>.
                  </td>
                </tr>
              )}
              {rows.map((row) => (
                <tr key={row.slug} className="border-b border-slate-100">
                  <td className="px-4 py-3 font-medium text-ocean">{row.label}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{row.slug}</td>
                  <td className="px-4 py-3">{row.hasPackage ? "Yes" : "Template only"}</td>
                  <td className="px-4 py-3">
                    {row.dayCount > 0 ? row.dayCount : <span className="text-slate-400">Empty</span>}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/itineraries/${encodeURIComponent(row.slug)}`}
                      className="font-medium text-sky-800 hover:underline"
                    >
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}

"use client";

import AdminShell from "@/components/admin/AdminShell";
import {
  fetchAdminDestinationProfiles,
  fetchAdminPropertyProfiles,
  type PropertyProfile,
} from "@/lib/adminApi";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

export default function AdminStaysPage() {
  const [properties, setProperties] = useState<PropertyProfile[]>([]);
  const [destinationNames, setDestinationNames] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([fetchAdminPropertyProfiles(), fetchAdminDestinationProfiles()])
      .then(([props, destinations]) => {
        setProperties(props);
        setDestinationNames(
          Object.fromEntries(destinations.map((dest) => [dest.slug, dest.name])),
        );
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  const sorted = useMemo(
    () => [...properties].sort((a, b) => a.name.localeCompare(b.name)),
    [properties],
  );

  return (
    <AdminShell>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ocean">Hotels & resorts</h1>
          <p className="text-sm text-slate-600">
            Full property profiles with public detail pages at{" "}
            <code className="text-xs">/stays/[slug]</code>.
          </p>
        </div>
        <Link
          href="/admin/stays/new"
          className="rounded-xl bg-coral px-4 py-2 text-sm font-semibold text-white hover:bg-coral-hover"
        >
          + Add property
        </Link>
      </div>

      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">City / place</th>
              <th className="px-4 py-3 font-medium">Destination</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Rating</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-slate-500">
                  No properties yet.{" "}
                  <Link href="/admin/stays/new" className="text-sky-800 underline">
                    Create one
                  </Link>
                  .
                </td>
              </tr>
            ) : null}
            {sorted.map((property) => (
              <tr key={property.slug} className="border-b border-slate-100">
                <td className="px-4 py-3 font-medium text-ocean">{property.name}</td>
                <td className="px-4 py-3 text-slate-600">
                  {property.cityName?.trim() ||
                    property.place?.trim() ||
                    "—"}
                  {property.cityName?.trim() && property.place?.trim()
                    ? ` · ${property.place.trim()}`
                    : null}
                </td>
                <td className="px-4 py-3">
                  {destinationNames[property.destinationSlug] ?? property.destinationSlug}
                </td>
                <td className="px-4 py-3">{property.category || "—"}</td>
                <td className="px-4 py-3 text-xs">
                  {typeof property.reviews === "number" ? property.reviews.toFixed(1) : "—"}
                </td>
                <td className="px-4 py-3 text-xs">
                  <span
                    className={
                      property.live !== false ? "font-medium text-emerald-700" : "text-slate-400"
                    }
                  >
                    {property.live !== false ? "Live" : "Draft"}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <Link
                    href={`/admin/stays/${property.slug}`}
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
    </AdminShell>
  );
}

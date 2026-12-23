"use client";

import AdminShell from "@/components/admin/AdminShell";
import { fetchAdminDestinationProfiles, type DestinationProfile } from "@/lib/adminApi";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function AdminDestinationsPage() {
  const [destinations, setDestinations] = useState<DestinationProfile[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAdminDestinationProfiles()
      .then(setDestinations)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  return (
    <AdminShell>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ocean">Destinations</h1>
          <p className="text-sm text-slate-600">
            Rich destination guides for the public site. Link packages from the package editor.
          </p>
        </div>
        <Link
          href="/admin/destinations/new"
          className="rounded-xl bg-coral px-4 py-2 text-sm font-semibold text-white hover:bg-coral-hover"
        >
          + Add destination
        </Link>
      </div>

      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Slug</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {destinations.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-slate-500">
                  No destinations yet.{" "}
                  <Link href="/admin/destinations/new" className="text-sky-800 underline">
                    Create one
                  </Link>
                  .
                </td>
              </tr>
            ) : null}
            {destinations.map((dest) => (
              <tr key={dest.slug} className="border-b border-slate-100">
                <td className="px-4 py-3 font-medium text-ocean">{dest.name}</td>
                <td className="px-4 py-3 font-mono text-xs">{dest.slug}</td>
                <td className="px-4 py-3">{dest.destinationType}</td>
                <td className="px-4 py-3 text-xs">
                  <span
                    className={
                      dest.live !== false ? "font-medium text-emerald-700" : "text-slate-400"
                    }
                  >
                    {dest.live !== false ? "Live" : "Unpublished"}
                  </span>
                  {dest.live !== false && dest.featured ? (
                    <span className="mt-0.5 block text-sky-800">On home</span>
                  ) : null}
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <Link
                    href={`/admin/destinations/${dest.slug}`}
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

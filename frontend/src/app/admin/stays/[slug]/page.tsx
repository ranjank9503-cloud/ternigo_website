"use client";

import AdminShell from "@/components/admin/AdminShell";
import PropertyProfileEditor from "@/components/admin/PropertyProfileEditor";
import {
  fetchAdminDestinationProfiles,
  fetchAdminPropertyProfiles,
  saveAdminPropertyProfiles,
  type PropertyProfile,
} from "@/lib/adminApi";
import { emptyPropertyProfile } from "@/lib/propertyProfileDefaults";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function AdminStayEditPage() {
  const params = useParams();
  const slugParam = String(params.slug ?? "");
  const isNew = slugParam === "new";
  const router = useRouter();

  const [all, setAll] = useState<PropertyProfile[]>([]);
  const [destinations, setDestinations] = useState<Awaited<ReturnType<typeof fetchAdminDestinationProfiles>>>([]);
  const [property, setProperty] = useState<PropertyProfile>(emptyPropertyProfile());
  const [index, setIndex] = useState(-1);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([fetchAdminPropertyProfiles(), fetchAdminDestinationProfiles()])
      .then(([properties, dests]) => {
        setAll(properties);
        setDestinations(dests);
        if (isNew) {
          setProperty(emptyPropertyProfile());
          setIndex(-1);
          return;
        }
        const idx = properties.findIndex((p) => p.slug === slugParam);
        if (idx === -1) {
          setError("Property not found.");
          return;
        }
        setIndex(idx);
        setProperty(properties[idx]);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [slugParam, isNew]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const slug =
        property.slug.trim() ||
        property.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
      const toSave = {
        ...property,
        slug,
        cityName: property.cityName?.trim() ?? "",
        place: property.place?.trim() ?? "",
      };
      const properties = [...all];
      if (isNew || index < 0) {
        properties.push(toSave);
      } else {
        properties[index] = toSave;
      }
      const saved = await saveAdminPropertyProfiles(properties);
      setAll(saved);
      const savedProperty =
        saved.find((p) => p.slug === slug) ?? saved.find((p) => p.name === toSave.name);
      setMessage("Property saved.");
      if (savedProperty) setProperty(savedProperty);
      if (isNew && savedProperty?.slug) {
        router.replace(`/admin/stays/${savedProperty.slug}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminShell>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/admin/stays" className="text-sm text-sky-800 hover:underline">
            ← All properties
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-ocean">
            {isNew ? "New hotel / resort" : property.name || "Edit property"}
          </h1>
        </div>
        {property.slug && property.live !== false ? (
          <Link
            href={`/stays/${property.slug}`}
            target="_blank"
            className="text-sm font-medium text-sky-800 hover:underline"
          >
            Preview public page
          </Link>
        ) : null}
      </div>

      {error ? <p className="mb-4 text-sm text-red-600">{error}</p> : null}
      {message ? <p className="mb-4 text-sm text-emerald-700">{message}</p> : null}

      <form onSubmit={onSave} className="max-w-3xl space-y-4 pb-16">
        <PropertyProfileEditor
          property={property}
          destinations={destinations}
          onChange={setProperty}
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-ocean px-6 py-2.5 text-sm font-semibold text-white hover:bg-ocean/90 disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save property"}
        </button>
      </form>
    </AdminShell>
  );
}

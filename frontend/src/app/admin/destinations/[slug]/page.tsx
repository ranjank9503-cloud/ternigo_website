"use client";

import AdminShell from "@/components/admin/AdminShell";
import DestinationProfileEditor from "@/components/admin/DestinationProfileEditor";
import {
  fetchAdminDestinationProfiles,
  saveAdminDestinationProfiles,
  type DestinationProfile,
} from "@/lib/adminApi";
import { emptyDestinationProfile } from "@/lib/destinationProfileDefaults";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function AdminDestinationEditPage() {
  const params = useParams();
  const slugParam = String(params.slug ?? "");
  const isNew = slugParam === "new";
  const router = useRouter();

  const [all, setAll] = useState<DestinationProfile[]>([]);
  const [profile, setProfile] = useState<DestinationProfile>(emptyDestinationProfile());
  const [index, setIndex] = useState(-1);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchAdminDestinationProfiles()
      .then((destinations) => {
        setAll(destinations);
        if (isNew) {
          setProfile(emptyDestinationProfile());
          setIndex(-1);
          return;
        }
        const idx = destinations.findIndex((d) => d.slug === slugParam);
        if (idx === -1) {
          setError("Destination not found.");
          return;
        }
        setIndex(idx);
        setProfile(destinations[idx]);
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
        profile.slug.trim() ||
        profile.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
      const toSave = {
        ...profile,
        slug,
        inquiryName: profile.inquiryName || profile.name,
        airports: profile.airports.filter((a) => a.code.trim() || a.name.trim()),
        vibes: profile.vibes.map((v) => v.trim()).filter(Boolean),
        heroImages: profile.heroImages.map((url) => url.trim()).filter(Boolean),
      };
      const destinations = [...all];
      if (isNew || index < 0) {
        destinations.push(toSave);
      } else {
        destinations[index] = toSave;
      }
      const saved = await saveAdminDestinationProfiles(destinations);
      setAll(saved);
      const savedProfile = saved.find((d) => d.slug === profile.slug.trim()) ?? saved[saved.length - 1];
      setMessage("Destination saved.");
      if (isNew && savedProfile?.slug) {
        router.replace(`/admin/destinations/${savedProfile.slug}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  const title = isNew ? "New destination" : profile.name || "Edit destination";

  return (
    <AdminShell>
      <Link href="/admin/destinations" className="text-sm text-sky-800 hover:underline">
        ← All destinations
      </Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ocean">{title}</h1>
          {profile.slug ? (
            <p className="text-sm text-slate-500 font-mono">{profile.slug}</p>
          ) : null}
        </div>
        <div className="flex gap-2">
          {profile.slug ? (
            <Link
              href={`/destinations/${profile.slug}`}
              target="_blank"
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-ocean hover:bg-white"
            >
              Preview
            </Link>
          ) : null}
          <button
            type="submit"
            form="destination-form"
            disabled={saving}
            className="rounded-xl bg-ocean px-4 py-2 text-sm font-semibold text-white hover:bg-ocean/90 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>

      {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}
      {message ? <p className="mt-4 text-sm text-emerald-700">{message}</p> : null}

      <form id="destination-form" onSubmit={onSave} className="mt-6">
        <DestinationProfileEditor profile={profile} onChange={setProfile} />
      </form>
    </AdminShell>
  );
}

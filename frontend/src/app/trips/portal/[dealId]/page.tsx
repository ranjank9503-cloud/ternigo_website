"use client";

import TripPortalView from "@/components/trips/TripPortalView";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import { fetchCurrentTraveler } from "@/lib/authApi";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function TripPortalPage() {
  const params = useParams();
  const dealId = String(params.dealId ?? "");
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!dealId) return;
    fetchCurrentTraveler()
      .then((user) => {
        if (!user) {
          router.replace(`/login?next=${encodeURIComponent(`/trips/portal/${dealId}`)}`);
          return;
        }
        setReady(true);
      })
      .catch(() => router.replace("/login"));
  }, [dealId, router]);

  return (
    <div className="flex min-h-screen flex-col bg-arctic">
      <SiteHeader variant="light" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <Link href="/account" className="text-sm font-semibold text-ocean hover:text-coral">
          ← Your account
        </Link>
        <div className="mt-6">{ready && dealId ? <TripPortalView dealId={dealId} /> : <p className="text-slate-500">Loading…</p>}</div>
      </main>
      <SiteFooter destinations={[]} />
    </div>
  );
}
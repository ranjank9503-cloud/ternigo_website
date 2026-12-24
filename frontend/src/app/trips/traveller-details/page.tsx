"use client";

import PortalTravellerDetailsForm from "@/components/trips/PortalTravellerDetailsForm";
import Link from "next/link";

export default function TravellerDetailsPage() {
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6 px-4 py-10">
      <header>
        <Link href="/account" className="text-sm font-semibold text-ocean">
          ← My account
        </Link>
        <h1 className="font-display mt-2 text-2xl font-bold text-ocean-dark">Traveller details</h1>
        <p className="mt-1 text-sm text-slate-600">
          FM7 · Keep your name and mobile up to date for trip updates and WhatsApp.
        </p>
      </header>
      <PortalTravellerDetailsForm />
    </div>
  );
}
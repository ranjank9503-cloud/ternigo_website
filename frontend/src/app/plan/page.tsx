import TripPlanner from "@/components/planner/TripPlanner";
import SiteHeader from "@/components/layout/SiteHeader";
import { buildPageMetadata } from "@/lib/pageSeo";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata("plan", {
    title: "Plan your trip — Ternigo",
    description: "Chat with Ternigo to narrow destinations on the map and build a curated itinerary.",
  });
}

export default function PlanPage() {
  return (
    <>
      <SiteHeader variant="light" />
      <main className="bg-cream px-3 py-4 pt-24 sm:px-6">
        <TripPlanner />
      </main>
    </>
  );
}

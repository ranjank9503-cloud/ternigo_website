import DestinationGrid from "@/components/destinations/DestinationGrid";
import FadeIn from "@/components/motion/FadeIn";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import { EMPTY_SITE_CATALOG, fetchCatalog, fetchTravelDestinations } from "@/lib/api";
import { buildPageMetadata } from "@/lib/pageSeo";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata("destinations", {
    title: "Destinations — Ternigo Trips",
    description:
      "Explore destination guides, handpicked stays and experiences, and bookable itineraries with Ternigo.",
  });
}

export default async function DestinationsPage() {
  const [catalog, destinations] = await Promise.all([
    fetchCatalog().catch(() => EMPTY_SITE_CATALOG),
    fetchTravelDestinations().catch(() => []),
  ]);

  return (
    <>
      <SiteHeader variant="light" />
      <main className="relative min-h-screen overflow-hidden bg-arctic pt-28 pb-20">
        <div className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full bg-coral/10 blur-3xl motion-safe:animate-pulse-soft" />
        <div className="relative mx-auto max-w-7xl px-6">
          <FadeIn className="mb-12 max-w-2xl">
            <p className="mb-3 text-xs font-bold tracking-widest text-coral uppercase">Destinations</p>
            <h1 className="mb-4 text-4xl font-bold text-ocean">Explore the world</h1>
            <p className="text-slate-600">
              Deep destination guides with practical travel intel, handpicked stays and experiences,
              and bookable itineraries for each place.
            </p>
          </FadeIn>

          <DestinationGrid destinations={destinations} />
        </div>
      </main>
      <SiteFooter destinations={catalog.inquiryDestinations} />
    </>
  );
}

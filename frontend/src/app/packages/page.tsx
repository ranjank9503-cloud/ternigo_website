import PackageGrid from "@/components/destinations/PackageGrid";
import FadeIn from "@/components/motion/FadeIn";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import {
  EMPTY_SITE_CATALOG,
  fetchCatalog,
  fetchPackages,
  fetchTravelDestinations,
} from "@/lib/api";
import { buildPageMetadata } from "@/lib/pageSeo";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata("packages", {
    title: "Travel packages — Ternigo Trips",
    description:
      "Browse curated travel packages by destination and style. Review day-by-day itineraries and book with Ternigo experts.",
  });
}

export default async function PackagesPage() {
  const [catalog, packages, destinations] = await Promise.all([
    fetchCatalog().catch(() => EMPTY_SITE_CATALOG),
    fetchPackages().catch(() => []),
    fetchTravelDestinations().catch(() => []),
  ]);

  const destinationTypeBySlug = Object.fromEntries(
    destinations.map((d) => [d.slug, d.destinationType]),
  ) as Record<string, "Domestic" | "International">;

  return (
    <>
      <SiteHeader variant="light" />
      <main className="relative min-h-screen overflow-hidden bg-arctic pt-28 pb-20">
        <div className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full bg-coral/10 blur-3xl motion-safe:animate-pulse-soft" />
        <div className="relative mx-auto max-w-7xl px-6">
          <FadeIn className="mb-12 max-w-2xl">
            <p className="mb-3 text-xs font-bold tracking-widest text-coral uppercase">
              Curated journeys
            </p>
            <h1 className="mb-4 text-4xl font-bold text-ocean">All packages</h1>
            <p className="text-slate-600">
              Choose a package, review a dated day-by-day timeline, add requests on any day, and
              submit your booking to our travel experts.
            </p>
          </FadeIn>

          <PackageGrid packages={packages} destinationTypeBySlug={destinationTypeBySlug} />
        </div>
      </main>
      <SiteFooter destinations={catalog.inquiryDestinations} />
    </>
  );
}

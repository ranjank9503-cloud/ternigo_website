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
import { resolveTravelThemeBySlug, travelThemeSlug } from "@/lib/travelThemes";
import Link from "next/link";
import { buildRouteMetadata } from "@/lib/pageSeo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type PageProps = {
  params: Promise<{ themeSlug: string }>;
};

export async function generateStaticParams() {
  const catalog = await fetchCatalog().catch(() => EMPTY_SITE_CATALOG);
  return catalog.travelStyles.map((name) => ({
    themeSlug: travelThemeSlug(name),
  }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { themeSlug } = await params;
  const catalog = await fetchCatalog().catch(() => EMPTY_SITE_CATALOG);
  const theme = resolveTravelThemeBySlug(themeSlug, catalog.travelStyles);
  if (!theme) {
    return buildRouteMetadata({
      path: `/packages/themes/${themeSlug}`,
      title: "Travel style — Ternigo",
      description: "Browse curated travel packages with Ternigo.",
    });
  }
  return buildRouteMetadata({
    path: `/packages/themes/${themeSlug}`,
    title: `${theme} — Packages — Ternigo`,
    description: `Curated ${theme.toLowerCase()} itineraries you can review day by day and book with Ternigo.`,
  });
}

export default async function PackagesByThemePage({ params }: PageProps) {
  const { themeSlug } = await params;
  const catalog = await fetchCatalog().catch(() => EMPTY_SITE_CATALOG);
  const theme = resolveTravelThemeBySlug(themeSlug, catalog.travelStyles);
  if (!theme) notFound();

  const [packages, destinations] = await Promise.all([
    fetchPackages({ themeSlug }).catch(() => []),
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
            <p className="mb-3 text-xs font-bold tracking-widest text-coral uppercase">Travel style</p>
            <h1 className="mb-4 text-4xl font-bold text-ocean">{theme}</h1>
            <p className="text-slate-600">
              Itineraries tagged for {theme.toLowerCase()} travelers — open any package for a dated
              timeline, add requests, and submit your booking to our experts.
            </p>
          </FadeIn>

          {packages.length ? (
            <PackageGrid packages={packages} destinationTypeBySlug={destinationTypeBySlug} />
          ) : (
            <p className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center text-slate-600">
              No packages are tagged with this travel style yet. Browse{" "}
              <Link href="/packages" className="font-semibold text-coral hover:text-coral-hover">
                all packages
              </Link>{" "}
              or pick another style from the menu above.
            </p>
          )}
        </div>
      </main>
      <SiteFooter destinations={catalog.inquiryDestinations} />
    </>
  );
}

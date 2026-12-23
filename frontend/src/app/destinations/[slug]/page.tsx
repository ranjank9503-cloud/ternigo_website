import { notFound, redirect } from "next/navigation";
import DestinationDetailView from "@/components/destinations/DestinationDetailView";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import { EMPTY_SITE_CATALOG, fetchCatalog, fetchPackage, fetchTravelDestination } from "@/lib/api";
import { buildRouteMetadata, destinationGuidePageTitle } from "@/lib/pageSeo";
import type { Metadata } from "next";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const destination = await fetchTravelDestination(slug);
    const title = destinationGuidePageTitle({
      slug,
      name: destination.name,
      inquiryName: destination.inquiryName,
    });
    const description =
      destination.description?.trim() ||
      `Explore ${destination.name}: stays, experiences, visa notes, and bookable itineraries with Ternigo.`;
    return buildRouteMetadata({
      path: `/destinations/${slug}`,
      title,
      description,
      image: destination.thumbnailImage || destination.heroImages?.[0],
    });
  } catch {
    return buildRouteMetadata({
      path: `/destinations/${slug}`,
      title: "Destination — Ternigo Trips",
      description: "Explore destination guides and bookable itineraries with Ternigo.",
    });
  }
}

export default async function DestinationDetailPage({ params }: PageProps) {
  const { slug } = await params;

  let destination;
  try {
    destination = await fetchTravelDestination(slug);
  } catch {
    try {
      const pkg = await fetchPackage(slug);
      redirect(`/book/${pkg.slug}`);
    } catch {
      notFound();
    }
  }

  const catalog = await fetchCatalog().catch(() => EMPTY_SITE_CATALOG);

  return (
    <>
      <SiteHeader variant="light" />
      <main className="relative min-h-screen overflow-hidden bg-arctic pt-28 pb-20">
        <div className="pointer-events-none absolute top-32 right-10 h-48 w-48 rounded-full bg-coral/10 blur-3xl motion-safe:animate-pulse-soft" />
        <div className="relative mx-auto max-w-7xl px-6">
          <DestinationDetailView destination={destination} />
        </div>
      </main>
      <SiteFooter destinations={catalog.inquiryDestinations} />
    </>
  );
}

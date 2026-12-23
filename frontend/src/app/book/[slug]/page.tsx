import { notFound } from "next/navigation";
import BookingWizard from "@/components/booking/BookingWizard";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import { fetchCatalog, fetchDestination } from "@/lib/api";
import { buildRouteMetadata } from "@/lib/pageSeo";
import type { Metadata } from "next";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const destination = await fetchDestination(slug);
    const title = `${destination.title || destination.inquiryName} — Ternigo Trips`;
    const description =
      destination.description?.trim() ||
      `${destination.region ? `${destination.region} · ` : ""}${destination.duration || "Custom duration"} — book with Ternigo travel experts.`;
    return buildRouteMetadata({
      path: `/book/${slug}`,
      title,
      description,
      image: destination.image,
    });
  } catch {
    return buildRouteMetadata({
      path: `/book/${slug}`,
      title: "Book your trip — Ternigo Trips",
      description: "Review your itinerary and book with Ternigo.",
    });
  }
}

export default async function BookDestinationPage({ params }: PageProps) {
  const { slug } = await params;

  let destination;
  try {
    destination = await fetchDestination(slug);
  } catch {
    notFound();
  }

  const catalog = await fetchCatalog().catch(() => notFound());
  if (!catalog.travelStyles.length || !catalog.durations.length) {
    notFound();
  }

  return (
    <>
      <SiteHeader variant="light" />
      <main className="relative min-h-screen overflow-hidden bg-cream pt-28 pb-20">
        <div className="pointer-events-none absolute top-24 left-0 h-56 w-56 rounded-full bg-forest/5 blur-3xl" />
        <div className="pointer-events-none absolute right-0 bottom-20 h-64 w-64 rounded-full bg-gold/10 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-6">
          <BookingWizard destination={destination} catalog={catalog} />
        </div>
      </main>
      <SiteFooter destinations={catalog.inquiryDestinations} />
    </>
  );
}

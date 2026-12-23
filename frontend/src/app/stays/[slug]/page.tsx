import { notFound } from "next/navigation";
import PropertyDetailView from "@/components/properties/PropertyDetailView";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import { EMPTY_SITE_CATALOG, fetchCatalog, fetchProperty } from "@/lib/api";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function PropertyDetailPage({ params }: PageProps) {
  const { slug } = await params;

  let property;
  try {
    property = await fetchProperty(slug);
  } catch {
    notFound();
  }

  const catalog = await fetchCatalog().catch(() => EMPTY_SITE_CATALOG);

  return (
    <>
      <SiteHeader variant="light" />
      <main className="relative min-h-screen overflow-hidden bg-arctic pt-28 pb-20">
        <div className="relative mx-auto max-w-7xl px-6">
          <PropertyDetailView property={property} />
        </div>
      </main>
      <SiteFooter destinations={catalog.inquiryDestinations} />
    </>
  );
}

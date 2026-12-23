import PublicTravellerQuoteView from "@/components/quote/PublicTravellerQuoteView";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import { EMPTY_SITE_CATALOG, fetchCatalog, fetchPublicQuote } from "@/lib/api";
import { notFound } from "next/navigation";

type PageProps = {
  params: Promise<{ token: string }>;
};

export const dynamic = "force-dynamic";

export default async function TravellerQuotePage({ params }: PageProps) {
  const { token } = await params;

  let payload;
  try {
    payload = await fetchPublicQuote(token);
  } catch {
    notFound();
  }

  const catalog = await fetchCatalog().catch(() => EMPTY_SITE_CATALOG);

  return (
    <>
      <SiteHeader variant="light" />
      <main className="relative min-h-screen overflow-hidden bg-cream pb-20 pt-28">
        <div className="relative mx-auto px-6">
          <PublicTravellerQuoteView token={token} initial={payload} />
        </div>
      </main>
      <SiteFooter destinations={catalog.inquiryDestinations} />
    </>
  );
}
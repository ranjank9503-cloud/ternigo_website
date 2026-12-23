import FaqAccordion from "@/components/faq/FaqAccordion";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import FadeIn from "@/components/motion/FadeIn";
import { EMPTY_SITE_CATALOG, EMPTY_FAQ, fetchCatalog, fetchFaq } from "@/lib/api";
import { buildPageMetadata } from "@/lib/pageSeo";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata("faq", {
    title: "FAQ — Ternigo Trips",
    description: "Answers to common questions about booking, payments, and travel with Ternigo.",
  });
}

export default async function FaqPage() {
  const [catalog, faq] = await Promise.all([
    fetchCatalog().catch(() => EMPTY_SITE_CATALOG),
    fetchFaq().catch(() => EMPTY_FAQ),
  ]);

  return (
    <>
      <SiteHeader variant="light" />
      <main className="relative min-h-screen bg-arctic pt-28 pb-20">
        <div className="relative mx-auto max-w-3xl px-6">
          <FadeIn>
            <p className="mb-2 text-xs font-bold tracking-widest text-coral uppercase">Help</p>
            <h1 className="mb-4 text-3xl font-bold text-ocean sm:text-4xl">Frequently asked questions</h1>
            <p className="text-sm text-slate-500">
              Quick answers about planning and booking with Ternigo. Still stuck?{" "}
              <a href="mailto:support@teringo.in" className="font-medium text-coral hover:underline">
                support@teringo.in
              </a>
            </p>
          </FadeIn>
          <div className="mt-10">
            <FaqAccordion items={faq.items} />
          </div>
        </div>
      </main>
      <SiteFooter destinations={catalog.inquiryDestinations} />
    </>
  );
}
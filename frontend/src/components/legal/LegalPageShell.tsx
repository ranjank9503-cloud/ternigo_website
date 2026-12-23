import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import FadeIn from "@/components/motion/FadeIn";
import { EMPTY_SITE_CATALOG, fetchCatalog } from "@/lib/api";
import type { ReactNode } from "react";

type LegalPageShellProps = {
  title: string;
  effectiveDate: string;
  lastUpdated: string;
  children: ReactNode;
};

export default async function LegalPageShell({
  title,
  effectiveDate,
  lastUpdated,
  children,
}: LegalPageShellProps) {
  const catalog = await fetchCatalog().catch(() => EMPTY_SITE_CATALOG);

  return (
    <>
      <SiteHeader variant="light" />
      <main className="relative min-h-screen bg-arctic pt-28 pb-20">
        <div className="relative mx-auto max-w-3xl px-6">
          <FadeIn>
            <p className="mb-2 text-xs font-bold tracking-widest text-coral uppercase">Legal</p>
            <h1 className="mb-4 text-3xl font-bold text-ocean sm:text-4xl">{title}</h1>
            <p className="text-sm text-slate-500">
              Effective Date: {effectiveDate}
              <span className="mx-2 text-slate-300">·</span>
              Last Updated: {lastUpdated}
            </p>
          </FadeIn>
          <div className="mt-10 space-y-10 text-sm leading-relaxed text-slate-600">{children}</div>
        </div>
      </main>
      <SiteFooter destinations={catalog.inquiryDestinations} />
    </>
  );
}

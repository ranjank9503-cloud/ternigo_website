import SiteAnalytics from "@/components/analytics/SiteAnalytics";
import AttributionCapture from "@/components/AttributionCapture";
import TernigoGlobeLoader from "@/components/motion/TernigoGlobeLoader";
import { TERNIGO_LOGO_ICON_SRC } from "@/lib/brandAssets";
import { buildPageMetadata } from "@/lib/pageSeo";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
});

const ROOT_METADATA_FALLBACK: Metadata = {
  title: "Ternigo Trips — Explore Beyond",
  description:
    "Personalised journeys, thoughtfully planned around you. The convenience of smart technology combined with the confidence of travel experts.",
  icons: {
    icon: TERNIGO_LOGO_ICON_SRC,
    apple: TERNIGO_LOGO_ICON_SRC,
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const resolved = await buildPageMetadata("global", ROOT_METADATA_FALLBACK);
  return {
    ...resolved,
    icons: ROOT_METADATA_FALLBACK.icons,
  };
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${plusJakarta.variable} h-full scroll-smooth`}>
      <body className="min-h-full bg-arctic font-sans text-slate-800 antialiased selection:bg-coral selection:text-white">
        <SiteAnalytics />
        <TernigoGlobeLoader />
        <AttributionCapture />
        {children}
      </body>
    </html>
  );
}

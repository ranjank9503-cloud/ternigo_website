import HomePage from "@/components/HomePage";
import { EMPTY_SITE_CATALOG, fetchCatalog } from "@/lib/api";
import { buildPageMetadata } from "@/lib/pageSeo";
import type { Metadata } from "next";

const emptyCatalog = EMPTY_SITE_CATALOG;

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata("home", {
    title: "Ternigo Trips — Explore Beyond",
    description:
      "Personalised journeys, thoughtfully planned around you. The convenience of smart technology combined with the confidence of travel experts.",
  });
}

export default async function Home() {
  let catalog = emptyCatalog;

  try {
    catalog = await fetchCatalog();
  } catch {
    // Homepage still renders; form and destination grid stay empty until API is reachable.
  }

  return <HomePage catalog={catalog} />;
}

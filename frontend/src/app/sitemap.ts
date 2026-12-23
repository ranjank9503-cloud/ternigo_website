import type { MetadataRoute } from "next";
import {
  API_BASE,
  EMPTY_SITE_CATALOG,
  fetchCatalog,
  fetchPackages,
  fetchTravelDestinations,
} from "@/lib/api";
import { travelThemeSlug } from "@/lib/travelThemes";
import { getSiteOrigin } from "@/lib/siteUrl";

type SitemapEntryOptions = {
  changeFrequency?: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority?: number;
};

function sitemapEntry(path: string, options?: SitemapEntryOptions): MetadataRoute.Sitemap[number] {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return {
    url: `${getSiteOrigin()}${normalizedPath}`,
    lastModified: new Date(),
    changeFrequency: options?.changeFrequency ?? "weekly",
    priority: options?.priority ?? 0.5,
  };
}

async function fetchPublicPropertySlugs(): Promise<string[]> {
  const res = await fetch(`${API_BASE}/api/properties`, { next: { revalidate: 3600 } });
  if (!res.ok) return [];
  const data = (await res.json()) as { properties?: { slug?: string }[] };
  return (data.properties ?? [])
    .map((property) => String(property.slug ?? "").trim())
    .filter(Boolean);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    sitemapEntry("/", { changeFrequency: "daily", priority: 1 }),
    sitemapEntry("/destinations", { priority: 0.9 }),
    sitemapEntry("/packages", { priority: 0.9 }),
    sitemapEntry("/plan", { priority: 0.8 }),
    sitemapEntry("/privacy", { changeFrequency: "yearly", priority: 0.3 }),
    sitemapEntry("/terms", { changeFrequency: "yearly", priority: 0.3 }),
    sitemapEntry("/cancellation-refund", { changeFrequency: "yearly", priority: 0.3 }),
    sitemapEntry("/faq", { changeFrequency: "weekly", priority: 0.5 }),
  ];

  const [catalog, destinations, packages, propertySlugs] = await Promise.all([
    fetchCatalog().catch(() => EMPTY_SITE_CATALOG),
    fetchTravelDestinations().catch(() => []),
    fetchPackages().catch(() => []),
    fetchPublicPropertySlugs().catch(() => [] as string[]),
  ]);

  const themeRoutes = catalog.travelStyles.map((name) =>
    sitemapEntry(`/packages/themes/${travelThemeSlug(name)}`, { priority: 0.7 }),
  );

  const destinationRoutes = destinations.map((destination) =>
    sitemapEntry(`/destinations/${destination.slug}`, { priority: 0.8 }),
  );

  const packageRoutes = packages.map((pkg) =>
    sitemapEntry(`/book/${pkg.slug}`, { priority: 0.85 }),
  );

  const stayRoutes = propertySlugs.map((slug) =>
    sitemapEntry(`/stays/${slug}`, { priority: 0.6 }),
  );

  return [
    ...staticRoutes,
    ...themeRoutes,
    ...destinationRoutes,
    ...packageRoutes,
    ...stayRoutes,
  ];
}

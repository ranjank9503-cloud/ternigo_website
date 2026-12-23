import type { Metadata } from "next";
import { API_BASE } from "@/lib/api";
import { plainTextFromHtml } from "@/lib/richText";
import { absoluteSiteUrl, getSiteOrigin } from "@/lib/siteUrl";
import { TERNIGO_LOGO_FULL_SRC } from "@/lib/brandAssets";

const DEFAULT_OG_IMAGE = () => absoluteSiteUrl(TERNIGO_LOGO_FULL_SRC);

/** Target 30–60 characters for document title (audit tools flag 70+). */
const META_TITLE_MAX_LEN = 60;

function titleCaseWords(value: string): string {
  return value
    .split(/[\s-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function shortPlaceLabelForTitle(opts: {
  slug: string;
  name: string;
  inquiryName?: string;
}): string {
  const inquiry = opts.inquiryName?.trim();
  if (inquiry) {
    const fromInquiry = inquiry.split("/")[0].split(",")[0].trim();
    if (fromInquiry && fromInquiry.length <= 32) return fromInquiry;
  }

  const displayName = opts.name.trim();
  if (displayName.length <= 32) {
    return displayName.split("/")[0].split(",")[0].trim() || displayName;
  }

  return titleCaseWords(opts.slug);
}

/** Short unique title for destination guide pages (avoids long marketing H1 names in the title tag). */
export function destinationGuidePageTitle(opts: {
  slug: string;
  name: string;
  inquiryName?: string;
}): string {
  const place = shortPlaceLabelForTitle(opts);
  const suffix = " | Ternigo";
  const title = `${place} Travel Guide${suffix}`;
  if (title.length <= META_TITLE_MAX_LEN) return title;

  const placeBudget = META_TITLE_MAX_LEN - suffix.length - " Travel Guide".length;
  const clipped = place.slice(0, Math.max(8, placeBudget)).trim();
  return `${clipped} Travel Guide${suffix}`;
}

function metaDescriptionText(value: unknown, maxLen = 160): string | undefined {
  if (value == null) return undefined;
  const plain = typeof value === "string" ? plainTextFromHtml(value) : String(value);
  const trimmed = plain.trim();
  if (!trimmed) return undefined;
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen - 1).trim()}…`;
}

export function enhancePageMetadata(
  metadata: Metadata,
  opts: {
    path: string;
    image?: string;
    ogType?: "website" | "article";
  },
): Metadata {
  const canonical = absoluteSiteUrl(opts.path);
  const ogImage = opts.image?.trim() ? opts.image.trim() : DEFAULT_OG_IMAGE();

  const title =
    typeof metadata.title === "string"
      ? metadata.title
      : typeof metadata.openGraph?.title === "string"
        ? metadata.openGraph.title
        : undefined;

  const description =
    typeof metadata.description === "string"
      ? metadata.description
      : typeof metadata.openGraph?.description === "string"
        ? metadata.openGraph.description
        : undefined;

  return {
    ...metadata,
    metadataBase: new URL(getSiteOrigin()),
    alternates: {
      ...(typeof metadata.alternates === "object" && metadata.alternates ? metadata.alternates : {}),
      canonical,
    },
    openGraph: {
      ...(typeof metadata.openGraph === "object" && metadata.openGraph ? metadata.openGraph : {}),
      type: opts.ogType ?? "website",
      url: canonical,
      siteName: "Ternigo Trips",
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      images: [{ url: ogImage, alt: "Ternigo Trips" }],
    },
    twitter: {
      ...(typeof metadata.twitter === "object" && metadata.twitter ? metadata.twitter : {}),
      card: "summary_large_image",
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      images: [ogImage],
    },
  };
}

export function buildRouteMetadata(input: {
  path: string;
  title: string;
  description: string;
  image?: string;
  noIndex?: boolean;
}): Metadata {
  const description = metaDescriptionText(input.description) ?? input.description;
  const base: Metadata = {
    title: input.title,
    description,
  };
  if (input.noIndex) {
    base.robots = { index: false, follow: false };
  }
  return enhancePageMetadata(base, { path: input.path, image: input.image });
}

export type PageSeoKey =
  | "global"
  | "home"
  | "destinations"
  | "packages"
  | "plan"
  | "faq"
  | "privacy"
  | "terms"
  | "cancellation-refund"
  | "login"
  | "signup";

export type ResolvedPageSeo = {
  key: string;
  path: string;
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  noIndex: boolean;
};

type PageSeoApiResponse = {
  pages: Record<string, ResolvedPageSeo>;
};

export async function fetchPageSeoMap(): Promise<Record<string, ResolvedPageSeo>> {
  const res = await fetch(`${API_BASE}/api/page-seo`, {
    next: { revalidate: 60 },
  });
  if (!res.ok) return {};
  const data = (await res.json()) as PageSeoApiResponse;
  return data.pages ?? {};
}

export async function buildPageMetadata(pageKey: PageSeoKey, fallback: Metadata = {}): Promise<Metadata> {
  const map: Record<string, ResolvedPageSeo> = await fetchPageSeoMap().catch(() => ({}));
  const seo = map[pageKey];

  const title = seo?.title || fallback.title;
  const rawDescription = seo?.description || fallback.description;
  const description =
    typeof rawDescription === "string"
      ? metaDescriptionText(rawDescription) ?? plainTextFromHtml(rawDescription)
      : rawDescription;
  const ogTitle = seo?.ogTitle || (typeof title === "string" ? title : undefined);
  const rawOgDescription = seo?.ogDescription || rawDescription;
  const ogDescription =
    typeof rawOgDescription === "string"
      ? metaDescriptionText(rawOgDescription) ?? plainTextFromHtml(String(rawOgDescription))
      : rawOgDescription;

  const metadata: Metadata = { ...fallback };
  if (title) metadata.title = title;
  if (description) metadata.description = description;

  metadata.openGraph = {
    ...(typeof fallback.openGraph === "object" && fallback.openGraph ? fallback.openGraph : {}),
    ...(ogTitle ? { title: ogTitle } : {}),
    ...(ogDescription ? { description: ogDescription } : {}),
  };

  if (seo?.noIndex) {
    metadata.robots = { index: false, follow: false };
  }

  if (pageKey === "global" || seo?.path === "/*") {
    return { ...metadata, metadataBase: new URL(getSiteOrigin()) };
  }

  const registryPath = seo?.path && seo.path !== "/*" ? seo.path : undefined;
  const path = registryPath ?? (pageKey === "home" ? "/" : `/${pageKey}`);

  return enhancePageMetadata(metadata, { path });
}
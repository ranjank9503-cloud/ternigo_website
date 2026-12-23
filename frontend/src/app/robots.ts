import type { MetadataRoute } from "next";

const DEFAULT_SITE_URL = "https://www.ternigo.in";

function getSiteOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim() || DEFAULT_SITE_URL;
  return raw.replace(/\/+$/, "");
}

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin/", "/account/", "/booking/"],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}

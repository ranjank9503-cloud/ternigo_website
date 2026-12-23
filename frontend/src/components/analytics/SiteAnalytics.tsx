"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";

const DEFAULT_GA_MEASUREMENT_ID = "G-94K8E5ZNEH";

function gaMeasurementId() {
  const fromEnv = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
  if (fromEnv === "false" || fromEnv === "0") return "";
  return fromEnv || DEFAULT_GA_MEASUREMENT_ID;
}

function gtmContainerId() {
  return process.env.NEXT_PUBLIC_GTM_ID?.trim() || "";
}

function analyticsDisabled() {
  const flag = process.env.NEXT_PUBLIC_ANALYTICS_DISABLED?.trim().toLowerCase();
  return flag === "true" || flag === "1";
}

/**
 * Google Analytics (GA4) + Google Tag Manager on all public pages.
 * Set NEXT_PUBLIC_GA_MEASUREMENT_ID / NEXT_PUBLIC_GTM_ID to override defaults.
 * Set NEXT_PUBLIC_ANALYTICS_DISABLED=true to turn off (e.g. local dev).
 */
export default function SiteAnalytics() {
  const pathname = usePathname() ?? "";

  if (analyticsDisabled()) return null;
  if (pathname.startsWith("/admin")) return null;

  const gaId = gaMeasurementId();
  const gtmId = gtmContainerId();
  const useGtmOnly = process.env.NEXT_PUBLIC_ANALYTICS_GTM_ONLY === "true";

  return (
    <>
      {gtmId ? (
        <>
          <Script id="google-tag-manager" strategy="afterInteractive">
            {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${gtmId}');`}
          </Script>
          <noscript>
            <iframe
              title="Google Tag Manager"
              src={`https://www.googletagmanager.com/ns.html?id=${gtmId}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        </>
      ) : null}

      {gaId && !useGtmOnly ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
            strategy="afterInteractive"
          />
          <Script id="google-analytics-gtag" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${gaId}');
            `}
          </Script>
        </>
      ) : null}
    </>
  );
}
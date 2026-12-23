"use client";

import TravelSplashScreen from "@/components/motion/TravelSplashScreen";
import { ENABLE_TERNIGO_PAGE_LOADER } from "@/lib/featureFlags";
import { isPackageBookingPath } from "@/lib/packageSplash";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/** Total splash visibility (ms) — keep in sync with `splash-progress` animation duration. */
const LOADER_MS = 3200;

export default function TernigoGlobeLoader() {
  const pathname = usePathname();
  const showForRoute = isPackageBookingPath(pathname);
  const [active, setActive] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!ENABLE_TERNIGO_PAGE_LOADER || !showForRoute) {
      setActive(false);
      return;
    }

    setActive(true);
    const timer = window.setTimeout(() => setActive(false), LOADER_MS);
    return () => window.clearTimeout(timer);
  }, [pathname, showForRoute]);

  if (!ENABLE_TERNIGO_PAGE_LOADER || !showForRoute || !active) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-ocean-dark animate-ternigo-loader-screen motion-reduce:animate-ternigo-loader-screen-reduced"
      role="status"
      aria-live="polite"
      aria-label="Loading Ternigo"
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_35%,rgba(14,165,233,0.14),transparent_60%)]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] [background-size:48px_48px]"
        aria-hidden
      />

      <div className="relative px-8">
        <TravelSplashScreen animate={!reduceMotion} />
      </div>
    </div>
  );
}

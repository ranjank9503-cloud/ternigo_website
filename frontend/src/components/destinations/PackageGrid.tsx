"use client";

import DestinationScopeFilterChips, {
  matchesDestinationScope,
  type DestinationScopeFilter,
} from "@/components/DestinationScopeFilterChips";
import PackageCard from "@/components/PackageCard";
import FadeIn from "@/components/motion/FadeIn";
import type { PackageSummary } from "@/lib/api";
import { useMemo, useState } from "react";

type PackageGridProps = {
  packages: PackageSummary[];
  destinationTypeBySlug?: Record<string, "Domestic" | "International">;
};

function packageDestinationType(
  place: PackageSummary,
  destinationTypeBySlug: Record<string, "Domestic" | "International"> | undefined,
): "Domestic" | "International" | undefined {
  const slug = (place.destinationSlug ?? place.slug).trim();
  return destinationTypeBySlug?.[slug];
}

export default function PackageGrid({ packages, destinationTypeBySlug }: PackageGridProps) {
  const [scope, setScope] = useState<DestinationScopeFilter>("all");

  const filtered = useMemo(
    () =>
      packages.filter((place) =>
        matchesDestinationScope(packageDestinationType(place, destinationTypeBySlug), scope),
      ),
    [packages, destinationTypeBySlug, scope],
  );

  return (
    <>
      <DestinationScopeFilterChips value={scope} onChange={setScope} />
      {filtered.length ? (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((place, index) => (
            <FadeIn key={place.slug} delayMs={index * 80}>
              <PackageCard place={place} />
            </FadeIn>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center text-slate-600">
          No packages match this filter yet. Try{" "}
          <button
            type="button"
            onClick={() => setScope("all")}
            className="font-semibold text-coral hover:text-coral-hover"
          >
            all destinations
          </button>
          .
        </p>
      )}
    </>
  );
}

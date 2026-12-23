"use client";

import DestinationScopeFilterChips, {
  matchesDestinationScope,
  type DestinationScopeFilter,
} from "@/components/DestinationScopeFilterChips";
import TravelDestinationCard from "@/components/destinations/TravelDestinationCard";
import FadeIn from "@/components/motion/FadeIn";
import type { TravelDestinationProfileSummary } from "@/lib/api";
import { useMemo, useState } from "react";

type DestinationGridProps = {
  destinations: TravelDestinationProfileSummary[];
};

export default function DestinationGrid({ destinations }: DestinationGridProps) {
  const [scope, setScope] = useState<DestinationScopeFilter>("all");

  const filtered = useMemo(
    () =>
      destinations.filter((destination) =>
        matchesDestinationScope(destination.destinationType, scope),
      ),
    [destinations, scope],
  );

  return (
    <>
      <DestinationScopeFilterChips value={scope} onChange={setScope} />
      {filtered.length ? (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((destination, index) => (
            <FadeIn key={destination.slug} delayMs={index * 80}>
              <TravelDestinationCard destination={destination} />
            </FadeIn>
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center text-slate-600">
          No destinations match this filter yet. Try{" "}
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

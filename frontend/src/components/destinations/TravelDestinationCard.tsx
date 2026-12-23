import Image from "next/image";
import Link from "next/link";
import type { TravelDestinationProfileSummary } from "@/lib/api";

type TravelDestinationCardProps = {
  destination: TravelDestinationProfileSummary;
  compact?: boolean;
};

function routeHint(destination: TravelDestinationProfileSummary) {
  if (destination.vibes.length >= 2) {
    return destination.vibes.slice(0, 3).join(" → ");
  }
  if (destination.recommendedDuration) {
    return destination.recommendedDuration;
  }
  return destination.vibes[0] ?? "Curated experiences";
}

export default function TravelDestinationCard({
  destination,
  compact,
}: TravelDestinationCardProps) {
  const image =
    destination.thumbnailImage ||
    "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&q=80";

  const hint = routeHint(destination);

  return (
    <div className="destination-card group relative overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition-all duration-500 motion-safe:hover:-translate-y-1.5 motion-safe:hover:shadow-xl motion-safe:hover:shadow-sky-blue/15">
      <div className={`relative overflow-hidden ${compact ? "h-48" : "h-64"}`}>
        <Image
          src={image}
          alt={destination.name}
          fill
          className="destination-card-image object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-[1.08]"
          sizes="(min-width: 768px) 33vw, 100vw"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ocean/85 via-ocean/25 to-transparent opacity-70 transition-opacity duration-500 motion-safe:group-hover:opacity-95"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0 bg-sky-blue/10 opacity-0 mix-blend-soft-light transition-opacity duration-500 motion-safe:group-hover:opacity-100"
          aria-hidden
        />

        <span className="absolute top-4 left-4 rounded-full bg-ocean/80 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md transition-transform duration-500 motion-safe:group-hover:-translate-y-0.5">
          {destination.destinationType}
        </span>
        {destination.vibes?.[0] ? (
          <span className="absolute top-4 right-4 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-ocean backdrop-blur-md transition-transform duration-500 motion-safe:group-hover:-translate-y-0.5">
            {destination.vibes[0]}
          </span>
        ) : null}

        <div className="absolute right-4 bottom-4 left-4 translate-y-3 opacity-0 transition-all duration-500 motion-safe:group-hover:translate-y-0 motion-safe:group-hover:opacity-100">
          <p className="text-[10px] font-bold tracking-[0.14em] text-sky-blue/90 uppercase">
            Trip vibe
          </p>
          <p className="mt-1 line-clamp-2 text-sm font-semibold text-white drop-shadow-sm">
            {hint}
          </p>
        </div>
      </div>
      <div className="relative p-6 transition-colors duration-500 motion-safe:group-hover:bg-slate-50/80">
        <h3 className="mb-2 text-xl font-bold text-ocean transition-colors motion-safe:group-hover:text-sky-blue">
          {destination.name}
        </h3>
        <p className="mb-4 line-clamp-2 text-sm leading-relaxed text-slate-600">
          {destination.description || "Explore curated stays, experiences, and itineraries."}
        </p>
        <div className="flex items-center justify-between border-t border-slate-200/60 pt-4">
          <span className="text-xs font-semibold text-slate-600">
            {destination.recommendedDuration || "Flexible duration"}
          </span>
          <Link
            href={`/destinations/${destination.slug}`}
            className="inline-flex items-center gap-1 text-sm font-bold text-coral transition-all motion-safe:group-hover:gap-2 motion-safe:group-hover:text-coral-hover"
          >
            Explore
            <span aria-hidden className="inline-block transition-transform motion-safe:group-hover:translate-x-0.5">
              →
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}

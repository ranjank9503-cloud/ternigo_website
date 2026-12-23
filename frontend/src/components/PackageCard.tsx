import Image from "next/image";
import Link from "next/link";
import { formatInr } from "@/lib/pricing";
import { packagePriceBasisShort } from "@/lib/packageCatalogMeta";
import type { FeaturedPackage, PackageSummary } from "@/lib/api";
import { isRichHtml, plainTextFromHtml } from "@/lib/richText";

type PackageCardProps = {
  place: PackageSummary | FeaturedPackage;
  compact?: boolean;
};
 
export default function PackageCard({ place, compact }: PackageCardProps) {
  const alt = "alt" in place && place.alt ? place.alt : place.title;
  const highlightsText = place.highlights
    ? isRichHtml(place.highlights)
      ? plainTextFromHtml(place.highlights)
      : place.highlights
    : "";
  
  return (
    <div
      className="group overflow-hidden rounded-2xl border border-slate-100 bg-arctic shadow-sm transition-all motion-safe:hover:-translate-y-1 motion-safe:hover:shadow-xl motion-safe:hover:shadow-sky-blue/10"
    >
      <div className={`relative overflow-hidden ${compact ? "h-48" : "h-64"}`}>
        <Image
          src={place.image}
          alt={alt}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(min-width: 768px) 33vw, 100vw"
        />
        <span className="absolute top-4 left-4 rounded-full bg-ocean/80 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
          {place.region}
        </span>
      </div>
      <div className="p-6">
        <h3 className="mb-2 text-xl font-bold text-ocean">{place.title}</h3>
        {highlightsText ? (
          <p className="mb-4 whitespace-pre-line text-xs leading-relaxed text-slate-500">
            {highlightsText}
          </p>
        ) : null}
        {"themes" in place && place.themes?.length ? (
          <p className="mb-3 text-[11px] font-medium text-slate-500">
            {place.themes.join(" · ")}
          </p>
        ) : null}
        <div className="flex items-center justify-between border-t border-slate-200/60 pt-4">
          <span className="text-xs font-semibold text-slate-600">
            {place.packagePrice
              ? `From ${formatInr(place.packagePrice)} ${packagePriceBasisShort(place.packagePriceBasis)}`
              : place.duration}
          </span>
          <Link
            href={`/book/${place.slug}`}
            className="text-sm font-bold text-coral hover:text-coral-hover"
          >
            View & Book →
          </Link>
        </div>
      </div>
    </div>
  );
}

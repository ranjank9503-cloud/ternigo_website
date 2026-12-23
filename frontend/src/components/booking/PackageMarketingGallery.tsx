"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import MediaGalleryModal from "@/components/booking/MediaGalleryModal";
import { mediaSrc } from "@/lib/media";

type Props = {
  title: string;
  coverImage?: string;
  gallery?: string[];
  className?: string;
};

export default function PackageMarketingGallery({
  title,
  coverImage,
  gallery = [],
  className = "",
}: Props) {
  const images = useMemo(() => {
    const extra = gallery.map((g) => g.trim()).filter(Boolean);
    if (!extra.length) return [];
    const cover = coverImage?.trim();
    const all = [...(cover ? [cover] : []), ...extra];
    return [...new Set(all)];
  }, [coverImage, gallery]);

  const resolved = useMemo(
    () => images.map((src) => mediaSrc(src)).filter((url) => url.startsWith("http")),
    [images],
  );

  const [modal, setModal] = useState<{ initialIndex: number } | null>(null);

  if (resolved.length === 0) return null;

  return (
    <>
      <section
        className={`rounded-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm sm:px-6 ${className}`}
        aria-labelledby="package-marketing-gallery"
      >
        <h2 id="package-marketing-gallery" className="text-sm font-bold text-ocean">
          Package photos
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Extra marketing shots from the catalog — day-by-day photos appear in the itinerary below.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {resolved.map((src, i) => (
            <button
              key={`${src}-${i}`}
              type="button"
              onClick={() => setModal({ initialIndex: i })}
              className="relative aspect-[4/3] overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50 text-left shadow-sm transition hover:ring-2 hover:ring-forest/30"
            >
              <Image
                src={src}
                alt={`${title} photo ${i + 1}`}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 50vw, 25vw"
                unoptimized={src.includes("X-Amz-Signature")}
              />
            </button>
          ))}
        </div>
      </section>


      <MediaGalleryModal
        title={title}
        images={images}
        open={modal !== null}
        initialIndex={modal?.initialIndex ?? 0}
        onClose={() => setModal(null)}
      />
    </>
  );
}

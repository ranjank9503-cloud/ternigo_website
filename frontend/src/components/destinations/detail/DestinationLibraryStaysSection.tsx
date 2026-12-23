"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import MediaGalleryModal from "@/components/booking/MediaGalleryModal";
import ExpandableDescription from "@/components/shared/ExpandableDescription";
import type { DestinationLibraryStay, PropertySummary } from "@/lib/api";
import { mediaSrc } from "@/lib/media";

type Props = {
  stays: DestinationLibraryStay[];
  propertyProfiles: PropertySummary[];
};

function resolveGallery(stay: DestinationLibraryStay): string[] {
  return [stay.image, ...(stay.gallery ?? [])]
    .map((src) => mediaSrc(src ?? ""))
    .filter((src) => src.startsWith("http"));
}

/** Library hotels not already shown via live property profile cards. */
function libraryStaysToShow(stays: DestinationLibraryStay[], properties: PropertySummary[]) {
  const propertySlugs = new Set(properties.map((p) => p.slug));
  return stays.filter((stay) => {
    if (stay.propertySlug && propertySlugs.has(stay.propertySlug)) return false;
    return Boolean(stay.name?.trim());
  });
}

export default function DestinationLibraryStaysSection({ stays, propertyProfiles }: Props) {
  const [galleryModal, setGalleryModal] = useState<{ title: string; images: string[] } | null>(
    null,
  );

  const items = libraryStaysToShow(stays, propertyProfiles);
  if (!items.length) return null;

  return (
    <>
      <section className="mt-16">
        <h2 className="mb-2 text-2xl font-bold text-ocean">More places to stay</h2>
        <p className="mb-6 text-sm text-slate-600">
          Curated stays from our destination guide — ask Ternigo to bundle these into your itinerary.
        </p>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {items.map((stay) => {
            const images = resolveGallery(stay);
            const thumb = images[0];
            const href = stay.propertySlug ? `/stays/${stay.propertySlug}` : null;
            const inner = (
              <>
                {thumb ? (
                  <div className="relative h-44 w-full shrink-0 md:h-auto md:min-h-[12rem] md:w-44">
                    <Image
                      src={thumb}
                      alt={stay.name}
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 100vw, 176px"
                      unoptimized={thumb.includes("X-Amz-Signature")}
                    />
                    {images.length > 1 ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setGalleryModal({ title: stay.name, images });
                        }}
                        className="absolute bottom-2 right-2 rounded-full bg-black/55 px-2 py-1 text-[10px] font-semibold text-white"
                      >
                        +{images.length - 1} photos
                      </button>
                    ) : null}
                  </div>
                ) : null}
                <div className="min-w-0 flex-1 p-4">
                  {stay.stayTier ? (
                    <p className="text-xs font-semibold text-sky-blue">{stay.stayTier}</p>
                  ) : null}
                  <h3 className="font-bold text-ocean">{stay.name}</h3>
                  {stay.location ? <p className="text-xs text-slate-500">{stay.location}</p> : null}
                  {stay.description ? (
                    <ExpandableDescription
                      text={stay.description}
                      html
                      className="mt-2 text-sm text-slate-600"
                    />
                  ) : null}
                  {href ? (
                    <p className="mt-3 text-xs font-semibold text-sky-800">View property →</p>
                  ) : (
                    <Link
                      href="/plan"
                      className="mt-3 inline-block text-xs font-semibold text-coral hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Plan with Ternigo →
                    </Link>
                  )}
                </div>
              </>
            );

            return href ? (
              <Link
                key={stay.slug ?? stay.name}
                href={href}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition hover:border-sky-200 hover:shadow-md md:flex-row"
              >
                {inner}
              </Link>
            ) : (
              <article
                key={stay.slug ?? stay.name}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm md:flex-row"
              >
                {inner}
              </article>
            );
          })}
        </div>
      </section>

      <MediaGalleryModal
        title={galleryModal?.title ?? "Gallery"}
        images={galleryModal?.images ?? []}
        open={Boolean(galleryModal)}
        onClose={() => setGalleryModal(null)}
      />
    </>
  );
}

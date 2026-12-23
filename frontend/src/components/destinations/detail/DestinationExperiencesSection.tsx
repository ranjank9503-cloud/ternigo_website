"use client";

import Image from "next/image";
import { useState } from "react";
import MediaGalleryModal from "@/components/booking/MediaGalleryModal";
import ExpandableDescription from "@/components/shared/ExpandableDescription";
import type { DestinationLibraryActivity } from "@/lib/api";
import { mediaSrc } from "@/lib/media";

type Props = {
  activities: DestinationLibraryActivity[];
};

function galleryForActivity(activity: DestinationLibraryActivity): string[] {
  return [activity.image, ...(activity.gallery ?? [])]
    .map((src) => mediaSrc(src))
    .filter((src) => src.startsWith("http"));
}

export default function DestinationExperiencesSection({ activities }: Props) {
  const [galleryModal, setGalleryModal] = useState<{ title: string; images: string[] } | null>(
    null,
  );

  if (!activities.length) return null;

  return (
    <>
      <section className="mt-16">
        <h2 className="mb-6 text-2xl font-bold text-ocean">Experiences & activities</h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {activities.map((activity) => {
            const images = galleryForActivity(activity);
            const thumb = images[0];
            return (
              <article
                key={activity.name}
                className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm"
              >
                {thumb ? (
                  <button
                    type="button"
                    onClick={() =>
                      images.length
                        ? setGalleryModal({ title: activity.name, images })
                        : undefined
                    }
                    className="relative block h-40 w-full text-left"
                    aria-label={`Photos for ${activity.name}`}
                  >
                    <Image
                      src={thumb}
                      alt={activity.name}
                      fill
                      className="object-cover"
                      sizes="50vw"
                      unoptimized={thumb.includes("X-Amz-Signature")}
                    />
                    {images.length > 1 ? (
                      <span className="absolute bottom-2 right-2 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white">
                        {images.length} photos
                      </span>
                    ) : null}
                  </button>
                ) : null}
                <div className="p-4">
                  <h3 className="font-bold text-ocean">{activity.name}</h3>
                  {activity.location ? (
                    <p className="text-xs text-slate-500">{activity.location}</p>
                  ) : null}
                  {activity.duration ? (
                    <p className="mt-1 text-xs font-medium text-sky-blue">{activity.duration}</p>
                  ) : null}
                  {activity.description ? (
                    <ExpandableDescription
                      text={activity.description}
                      html
                      className="mt-2 text-sm leading-relaxed text-slate-600"
                    />
                  ) : null}
                  {images.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => setGalleryModal({ title: activity.name, images })}
                      className="mt-3 text-xs font-semibold text-coral hover:underline"
                    >
                      View gallery
                    </button>
                  ) : null}
                </div>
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

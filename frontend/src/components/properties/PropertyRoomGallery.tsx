"use client";

import Image from "next/image";
import { mediaSrc } from "@/lib/media";

type Props = {
  roomName: string;
  images: string[];
  onOpenGallery: (title: string, images: string[], startIndex?: number) => void;
};

function resolveImages(raw: string[]): string[] {
  return raw.map(mediaSrc).filter((src) => src.startsWith("http"));
}

/** Presigned S3 URLs break Next image optimization when query params rotate. */
function PropertyGalleryImage({
  src,
  alt,
  sizes,
  priority,
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
}) {
  const unoptimized = src.includes("X-Amz-Signature") || src.includes("x-amz-signature");
  return (
    <Image
      src={src}
      alt={alt}
      fill
      className="object-cover"
      sizes={sizes}
      priority={priority}
      unoptimized={unoptimized}
    />
  );
}

export default function PropertyRoomGallery({ roomName, images, onOpenGallery }: Props) {
  const resolved = resolveImages(images);
  if (!resolved.length) return null;

  return (
    <div className="border-b border-slate-100 bg-slate-50 p-4 md:border-b-0 md:border-r md:border-slate-100">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Photos</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {resolved.map((src, i) => (
          <button
            key={`${src}-${i}`}
            type="button"
            onClick={() => onOpenGallery(roomName, resolved, i)}
            className="group relative aspect-[4/3] cursor-zoom-in overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm transition hover:ring-2 hover:ring-coral/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
            aria-label={`${roomName} photo ${i + 1} of ${resolved.length}`}
          >
            <PropertyGalleryImage
              src={src}
              alt={`${roomName} — photo ${i + 1}`}
              sizes="(max-width: 768px) 50vw, 25vw"
              priority={i === 0}
            />
          </button>
        ))}
      </div>
      {resolved.length > 1 ? (
        <button
          type="button"
          onClick={() => onOpenGallery(roomName, resolved, 0)}
          className="mt-3 text-sm font-medium text-coral hover:text-coral/80"
        >
          Open photo gallery ({resolved.length})
        </button>
      ) : null}
    </div>
  );
}

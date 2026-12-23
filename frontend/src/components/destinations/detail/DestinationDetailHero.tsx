"use client";

import Image from "next/image";
import { parseDestinationVideo } from "@/lib/videoEmbed";

type Props = {
  name: string;
  destinationType: string;
  vibes: string[];
  recommendedDuration?: string;
  heroImage: string;
  destinationVideo?: string;
};

export default function DestinationDetailHero({
  name,
  destinationType,
  vibes,
  recommendedDuration,
  heroImage,
  destinationVideo,
}: Props) {
  const video = parseDestinationVideo(destinationVideo);

  return (
    <div className="group relative h-[22rem] overflow-hidden sm:h-[28rem]">
      {video?.kind === "youtube" || video?.kind === "vimeo" ? (
        <iframe
          title={`${name} video`}
          src={video.embedUrl}
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover"
          allow="autoplay; fullscreen; picture-in-picture"
        />
      ) : video?.kind === "file" ? (
        <video
          className="absolute inset-0 h-full w-full object-cover"
          src={video.src}
          autoPlay
          muted
          loop
          playsInline
        />
      ) : (
        <Image
          src={heroImage}
          alt={name}
          fill
          className="object-cover transition-transform duration-700 motion-safe:group-hover:scale-105"
          priority
          sizes="100vw"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-ocean/90 via-ocean/35 to-ocean/20" />
      <div className="absolute right-0 bottom-0 left-0 p-8 text-white">
        <p className="mb-2 text-xs font-bold tracking-widest text-sky-200 uppercase">
          {destinationType}
          {vibes.length ? ` · ${vibes.join(" · ")}` : ""}
        </p>
        <h1 className="text-3xl font-bold sm:text-4xl">{name}</h1>
        {recommendedDuration ? (
          <p className="mt-2 text-sm text-slate-200">Recommended: {recommendedDuration}</p>
        ) : null}
      </div>
    </div>
  );
}

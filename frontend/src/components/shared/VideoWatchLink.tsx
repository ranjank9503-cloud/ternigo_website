"use client";

import { useState } from "react";
import { parseDestinationVideo } from "@/lib/videoEmbed";

type Props = {
  url: string;
  label?: string;
  className?: string;
};

export default function VideoWatchLink({ url, label = "Watch video", className }: Props) {
  const [open, setOpen] = useState(false);
  const video = parseDestinationVideo(url);

  if (!video) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={className ?? "text-sm font-medium text-coral hover:underline"}
      >
        {label}
      </a>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className ?? "text-sm font-medium text-coral hover:underline"}
      >
        {label}
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative aspect-video w-full max-w-3xl overflow-hidden rounded-2xl bg-black shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {video.kind === "youtube" || video.kind === "vimeo" ? (
              <iframe
                title={label}
                src={video.embedUrl.replace("autoplay=1", "autoplay=0").replace("background=1", "")}
                className="absolute inset-0 h-full w-full"
                allow="fullscreen"
              />
            ) : (
              <video src={video.src} controls className="h-full w-full" />
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute top-2 right-2 rounded-lg bg-black/50 px-3 py-1 text-sm text-white"
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

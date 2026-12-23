export type VideoEmbed =
  | { kind: "youtube"; embedUrl: string }
  | { kind: "vimeo"; embedUrl: string }
  | { kind: "file"; src: string };

export function parseDestinationVideo(input: string | undefined): VideoEmbed | null {
  const raw = String(input ?? "").trim();
  if (!raw) return null;

  if (/\.(mp4|webm)(\?|$)/i.test(raw) || raw.startsWith("blob:")) {
    return { kind: "file", src: raw };
  }

  try {
    const url = new URL(raw.includes("://") ? raw : `https://${raw}`);
    const host = url.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
      const id = url.pathname.slice(1).split("/")[0];
      if (id) return { kind: "youtube", embedUrl: `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0` };
    }
    if (host === "youtube.com" || host === "m.youtube.com") {
      const id = url.searchParams.get("v");
      if (id) return { kind: "youtube", embedUrl: `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0` };
      const shorts = url.pathname.match(/^\/shorts\/([^/]+)/);
      if (shorts?.[1]) {
        return {
          kind: "youtube",
          embedUrl: `https://www.youtube.com/embed/${shorts[1]}?autoplay=1&mute=1&loop=1&playlist=${shorts[1]}&controls=0`,
        };
      }
    }
    if (host === "vimeo.com") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      if (id) return { kind: "vimeo", embedUrl: `https://player.vimeo.com/video/${id}?background=1&autoplay=1&muted=1&loop=1` };
    }
  } catch {
    // not a URL
  }

  if (raw.length >= 8 && !raw.includes(" ")) {
    return { kind: "youtube", embedUrl: `https://www.youtube.com/embed/${raw}?autoplay=1&mute=1&loop=1&playlist=${raw}&controls=0` };
  }

  return null;
}

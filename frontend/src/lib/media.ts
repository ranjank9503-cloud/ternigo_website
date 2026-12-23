const CDN_BASE = process.env.NEXT_PUBLIC_CDN_URL?.replace(/\/$/, "") || "";
const S3_HOST =
  process.env.NEXT_PUBLIC_S3_HOST?.trim() ||
  "ternigo-media-prod.s3.ap-south-1.amazonaws.com";

/** Resolve stored image: HTTPS URL, CDN key, or pass-through signed URL from API. */
export function mediaSrc(stored: string | undefined | null): string {
  if (!stored) return "";
  const trimmed = stored.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  if (/^photo-[a-z0-9-]+$/i.test(trimmed)) {
    return `https://images.unsplash.com/${trimmed}?auto=format&fit=crop&q=80&w=1200`;
  }
  if (trimmed.startsWith("ternigo-media/")) {
    const key = trimmed.replace(/^\/+/, "");
    if (CDN_BASE) return `${CDN_BASE}/${key}`;
    return `https://${S3_HOST}/${key}`;
  }
  return trimmed;
}

export function isStoredMediaKey(value: string | undefined): boolean {
  return Boolean(value?.trim().startsWith("ternigo-media/"));
}

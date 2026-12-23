import { getMediaSignedUrl, isS3Key } from "./s3Storage.js";
import { isRemovedUnsplashRef, unsplashImageUrl } from "./unsplashMedia.js";

const TERNIGO_MEDIA_PREFIX = "ternigo-media/";

/** Seed data may store bare Unsplash photo ids (e.g. photo-1537996194471-e657df975ab4). */
export function expandStoredImageRef(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return "";
  if (/^photo-[a-z0-9-]+$/i.test(trimmed)) {
    return unsplashImageUrl(trimmed);
  }
  if (isRemovedUnsplashRef(trimmed)) return "";
  return trimmed;
}

/**
 * Normalize stored refs to an S3 object key (unsigned), including legacy full bucket URLs
 * saved on bookings/properties before we always stored keys only.
 */
export function extractS3ObjectKey(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  if (isS3Key(trimmed)) return trimmed.replace(/^\/+/, "");

  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
    return null;
  }

  try {
    const url = new URL(trimmed);
    const key = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
    if (!key.startsWith(TERNIGO_MEDIA_PREFIX)) return null;

    const bucket = String(process.env.AWS_S3_BUCKET ?? "").trim();
    const host = url.hostname.toLowerCase();

    if (bucket) {
      const virtualHosted = `${bucket.toLowerCase()}.s3.`;
      if (host.startsWith(virtualHosted) || host === `${bucket.toLowerCase()}.s3.amazonaws.com`) {
        return key;
      }
    }

    // Ternigo media buckets (prod, staging, etc.) — virtual-hosted style.
    if (/^ternigo-media(-[a-z0-9-]+)?\.s3(\.[a-z0-9-]+)?\.amazonaws\.com$/i.test(host)) {
      return key;
    }
  } catch {
    return null;
  }

  return null;
}

async function resolveSignedS3Ref(value) {
  const key = extractS3ObjectKey(value);
  if (!key) return null;
  return getMediaSignedUrl(key);
}

export async function resolveMediaUrl(value) {
  if (!value) return "";
  const trimmed = expandStoredImageRef(value);
  if (!trimmed) return "";

  const signed = await resolveSignedS3Ref(trimmed);
  if (signed) return signed;

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    if (isRemovedUnsplashRef(trimmed)) return "";
    return trimmed;
  }

  if (isS3Key(trimmed)) {
    return trimmed;
  }

  return trimmed;
}

export async function resolveMediaList(values) {
  if (!Array.isArray(values)) return [];
  return Promise.all(values.map((item) => resolveMediaUrl(item)));
}

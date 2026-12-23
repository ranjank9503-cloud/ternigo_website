import { resolveSignedImageUrl } from "./itineraryPdfMedia.js";

const MAX_BYTES = 3_500_000;

function isJpeg(buf) {
  return buf.length > 2 && buf[0] === 0xff && buf[1] === 0xd8;
}

function isPng(buf) {
  return buf.length > 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
}

function looksLikeWebp(buf) {
  if (buf.length < 16) return false;
  const riff = buf.subarray(0, 4).toString("ascii");
  const webp = buf.subarray(8, 12).toString("ascii");
  return riff === "RIFF" && webp === "WEBP";
}

async function normalizeForPdfKit(buf) {
  if (isJpeg(buf) || isPng(buf)) return buf;
  if (!looksLikeWebp(buf)) return null;
  try {
    const sharp = (await import("sharp")).default;
    return await sharp(buf).jpeg({ quality: 86 }).toBuffer();
  } catch {
    return null;
  }
}

/**
 * @param {string} rawUrl
 * @param {Map<string, Buffer | null>} [cache]
 * @returns {Promise<Buffer | null>}
 */
export async function fetchImageBuffer(rawUrl, cache = new Map()) {
  const url = await resolveSignedImageUrl(rawUrl);
  if (!url) return null;
  if (cache.has(url)) return cache.get(url) ?? null;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(18_000) });
    const contentType = res.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
    if (!res.ok || contentType.includes("xml") || contentType.includes("html")) {
      cache.set(url, null);
      return null;
    }
    const raw = Buffer.from(await res.arrayBuffer());
    if (raw.length < 64 || raw.length > MAX_BYTES) {
      cache.set(url, null);
      return null;
    }
    const buf = await normalizeForPdfKit(raw);
    if (!buf) {
      cache.set(url, null);
      return null;
    }
    cache.set(url, buf);
    return buf;
  } catch {
    cache.set(url, null);
    return null;
  }
}

/** @deprecated use fetchImageBuffer */
export async function fetchImageAsDataUri(url) {
  const buf = await fetchImageBuffer(url);
  if (!buf) return "";
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}

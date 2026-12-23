/** Unsplash photo IDs that 404 or were removed — do not serve in public responses. */
export const REMOVED_UNSPLASH_IDS = new Set([
  "photo-1451339816014-6b6b9b2e8e0a",
  "photo-1493976040374-85c8e712f1f9",
  "photo-1507048337477-0c4b5a4fe2d2",
  "photo-1518509562902-e7ef8050b67f",
  "photo-1518548419970-58e990b8ff21",
  "photo-1521783988139-89397d7616a6",
  "photo-1525625293386-3fa99bf39fd4",
  "photo-1528164344725-47542608770c",
  "photo-1528181304800-259b0884852e",
  "photo-1537953773345-d172ccf13cf4",
  "photo-1540202404-d0c5fe501c1c",
  "photo-1544161515-4ab6ce6db949",
  "photo-1552465011-b21e7a7a8fbc",
  "photo-1555400038-63f5f517ae39",
  "photo-1559592413-7cec4ca0f6ed",
  "photo-1563492065-454bf2154a8a",
  "photo-1563492065-60a3e4dcfb14",
  "photo-1564890369478-c89ca6d2cda4",
  "photo-1571008887538-b36bb695f378",
  "photo-1584131938217-7832e8c7b3d3",
  "photo-1589394815804-964ed0a2a2a4",
  "photo-1613499043975-73e7ba1251d8",
]);

export function photoIdFromImageRef(value) {
  const trimmed = String(value ?? "").trim();
  if (/^photo-[a-z0-9-]+$/i.test(trimmed)) return trimmed;
  const match = trimmed.match(/images\.unsplash\.com\/(photo-[a-z0-9-]+)/i);
  return match ? match[1] : "";
}

export function isRemovedUnsplashRef(value) {
  const id = photoIdFromImageRef(value);
  return Boolean(id && REMOVED_UNSPLASH_IDS.has(id));
}

export function unsplashImageUrl(photoId) {
  const id = String(photoId ?? "").trim();
  if (!id || isRemovedUnsplashRef(id)) return "";
  const normalized = id.startsWith("photo-") ? id : `photo-${id}`;
  if (isRemovedUnsplashRef(normalized)) return "";
  return `https://images.unsplash.com/${normalized}?auto=format&fit=crop&q=80&w=1200`;
}

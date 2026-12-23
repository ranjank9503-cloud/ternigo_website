/** Unpublished when `live: false`. Omitted or true = visible on the public site. */
export function isLive(record) {
  return record?.live !== false;
}

export function isFeaturedOnHome(record) {
  return Boolean(record?.featured) && isLive(record);
}

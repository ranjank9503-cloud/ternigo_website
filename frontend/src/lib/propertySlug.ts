/** Matches backend seed + property profile slugs: `{destination}-{hotel-name}` */
export function propertySlugForHotel(destinationSlug: string, hotelName: string): string {
  const dest = String(destinationSlug ?? "").trim();
  const slugPart = String(hotelName ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return dest && slugPart ? `${dest}-${slugPart}` : slugPart;
}

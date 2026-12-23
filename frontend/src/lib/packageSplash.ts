/** Show travel splash only on the public package booking / itinerary view. */
export function isPackageBookingPath(pathname: string): boolean {
  return pathname.startsWith("/book/") && pathname.length > "/book/".length;
}

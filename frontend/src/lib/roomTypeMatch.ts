export function normalizeRoomLabel(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export type RoomLike = { name: string };

export function findPropertyRoom<T extends RoomLike>(
  rooms: T[] | undefined,
  roomTypeName: string,
): T | undefined {
  if (!rooms?.length) return undefined;
  const needle = normalizeRoomLabel(roomTypeName);
  if (!needle) return undefined;

  const exact = rooms.find((r) => normalizeRoomLabel(r.name) === needle);
  if (exact) return exact;

  return rooms.find((r) => {
    const hay = normalizeRoomLabel(r.name);
    return hay.includes(needle) || needle.includes(hay);
  });
}
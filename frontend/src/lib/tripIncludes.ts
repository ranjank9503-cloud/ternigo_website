/** Split stored trip-includes copy into display lines (numbered lists, bullets, or · separators). */
export function parseTripIncludes(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const stripLeadingMarker = (line: string) =>
    line
      .replace(/^\d+[.)]\s*/, "")
      .replace(/^[-*•]\s*/, "")
      .trim();

  if (/^\d+[.)]\s/m.test(trimmed) || /\s\d+[.)]\s/.test(trimmed)) {
    const parts = trimmed
      .split(/\n|\s(?=\d+[.)]\s)/)
      .map(stripLeadingMarker)
      .filter(Boolean);
    if (parts.length > 0) return parts;
  }

  if (trimmed.includes(" · ")) {
    return trimmed
      .split(/\s·\s/)
      .map(stripLeadingMarker)
      .filter(Boolean);
  }

  if (trimmed.includes("\n")) {
    return trimmed
      .split(/\n+/)
      .map(stripLeadingMarker)
      .filter(Boolean);
  }

  return [trimmed];
}

/** True when stored copy looks like HTML from the admin rich text editor. */
export function isRichHtml(text: string): boolean {
  return /<[a-z][\s\S]*?>/i.test(text.trim());
}

/** Plain text for cards and list parsing when legacy HTML is present. */
export function plainTextFromHtml(html: string): string {
  const trimmed = html.trim();
  if (!trimmed) return "";
  if (!isRichHtml(trimmed)) return trimmed;
  return trimmed
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
    .replace(/<\/li>\s*<li[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
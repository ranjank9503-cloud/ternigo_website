function stripTags(html) {
  return String(html ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/li>\s*<li[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .trim();
}

function parseLines(text) {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return [];

  const plain = /<[a-z]/i.test(trimmed) ? stripTags(trimmed) : trimmed;

  if (plain.includes(" · ")) {
    return plain
      .split(/\s·\s/)
      .map((line) => line.replace(/^[-*•]\s*/, "").trim())
      .filter(Boolean);
  }

  if (plain.includes("\n")) {
    return plain
      .split(/\n+/)
      .map((line) => line.replace(/^\d+[.)]\s*/, "").replace(/^[-*•]\s*/, "").trim())
      .filter(Boolean);
  }

  if (/^[-*•]\s/m.test(plain)) {
    return plain
      .split(/\n+/)
      .map((line) => line.replace(/^[-*•]\s*/, "").trim())
      .filter(Boolean);
  }

  return [plain];
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Store inclusions/exclusions as HTML bullet lists for the admin rich text editor. */
export function formatTripListAsBulletHtml(text) {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return "";
  if (/<ul[\s>]/i.test(trimmed)) return trimmed;

  const items = parseLines(trimmed);
  if (items.length <= 1) return trimmed;
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

export function normalizeImportedTemplateLists(template) {
  if (!template || typeof template !== "object") return template;
  return {
    ...template,
    tripIncludes: formatTripListAsBulletHtml(template.tripIncludes),
    tripExcludes: formatTripListAsBulletHtml(template.tripExcludes),
  };
}

/** Plain-text bullet items from trip includes/excludes HTML or prose. */
export function tripListItemsFromHtml(html) {
  return parseLines(html);
}

export function tripListHtmlFromItems(items) {
  const list = (Array.isArray(items) ? items : [])
    .map((line) => String(line ?? "").trim())
    .filter(Boolean);
  if (!list.length) return "";
  return formatTripListAsBulletHtml(list.map((line) => `- ${line}`).join("\n"));
}
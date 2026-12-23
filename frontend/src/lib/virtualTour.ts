/** HTTPS virtual-tour embeds (e.g. Gecko Digital, Matterport). */

const BLOCKED_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0"]);

export function normalizeVirtualTourUrl(raw: string | undefined | null): string | undefined {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return undefined;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") return undefined;
    if (BLOCKED_HOSTS.has(url.hostname)) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

export function virtualTourLabel(url: string): string {
  if (url.includes("geckodigital.co")) return "360° virtual tour";
  if (url.includes("matterport.com")) return "3D walkthrough";
  return "Virtual tour";
}

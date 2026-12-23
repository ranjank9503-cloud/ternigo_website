import { randomUUID } from "node:crypto";

const DEFAULT_TTL_DAYS = 14;

function quotePublicTtlMs() {
  const days = Number(process.env.QUOTE_PUBLIC_TTL_DAYS ?? DEFAULT_TTL_DAYS);
  if (!Number.isFinite(days) || days < 1) return DEFAULT_TTL_DAYS * 24 * 60 * 60 * 1000;
  return days * 24 * 60 * 60 * 1000;
}

export function publicQuotePath(token) {
  return `/q/${encodeURIComponent(String(token ?? "").trim())}`;
}

export function publicQuoteUrl(token, siteOrigin) {
  const origin =
    String(siteOrigin ?? process.env.PUBLIC_SITE_URL ?? process.env.SITE_URL ?? "https://www.ternigo.in").replace(
      /\/+$/,
      "",
    );
  return `${origin}${publicQuotePath(token)}`;
}

export function newPublicQuoteToken() {
  return randomUUID();
}

export function quoteExpiresAtFromSend(sentAtIso) {
  const sent = sentAtIso ? new Date(sentAtIso).getTime() : Date.now();
  return new Date(sent + quotePublicTtlMs()).toISOString();
}
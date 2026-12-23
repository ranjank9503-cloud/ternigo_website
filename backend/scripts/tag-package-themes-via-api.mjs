#!/usr/bin/env node
/**
 * Apply theme tags to packages in production Postgres via Admin API (no DATABASE_URL).
 *
 *   cd backend
 *   npm run tag:package-themes:api
 */
import dotenv from "dotenv";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { normalizePlaceThemes } from "../src/travelThemes.js";

const backendRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: join(backendRoot, ".env") });

const localPath = join(backendRoot, ".env.local");
try {
  const localRaw = readFileSync(localPath, "utf8");
  const local = dotenv.parse(localRaw);
  for (const [key, value] of Object.entries(local)) {
    if (value === "[SENSITIVE]" || !String(value).trim()) continue;
    if (process.env[key] === undefined) process.env[key] = value;
  }
} catch {
  // no .env.local
}

const API_BASE =
  process.env.SEED_API_URL?.replace(/\/$/, "") ||
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "https://ternigo-api-one.vercel.app";

const username = process.env.ADMIN_USERNAME?.trim();
const password = process.env.ADMIN_PASSWORD?.trim();

/** slug → theme labels (must match catalog.travelStyles) */
const THEME_TAGS_BY_SLUG = {
  vietnam: ["First-Time International", "Experience Seeker"],
  bali: ["Couple / Honeymoon", "Experience Seeker"],
  thailand: ["Experience Seeker", "Young Professional"],
  europe: ["Young Professional", "First-Time International"],
  "sri-lanka": ["Family Vacation", "Experience Seeker"],
  maldives: ["Couple / Honeymoon", "Family Vacation"],
  singapore: ["First-Time International", "Family Vacation"],
};

async function adminFetch(path, token, init) {
  const res = await fetch(`${API_BASE}/api/admin${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : `HTTP ${res.status} ${path}`);
  }
  return data;
}

async function main() {
  if (!username || !password) {
    console.error("Set ADMIN_USERNAME and ADMIN_PASSWORD in backend/.env (same as Vercel ternigo-api).");
    process.exit(1);
  }

  console.log(`API: ${API_BASE}`);

  const loginRes = await fetch(`${API_BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const loginData = await loginRes.json().catch(() => ({}));
  if (!loginRes.ok || !loginData.token) {
    console.error(loginData.error || "Admin login failed. Check credentials match the API deployment.");
    process.exit(1);
  }
  const token = loginData.token;

  const remoteCatalog = await adminFetch("/catalog", token);
  const validNames = new Set(
    (remoteCatalog.travelStyles ?? []).map((s) => String(s).trim()).filter(Boolean),
  );
  if (!validNames.size) {
    console.error("Remote catalog has no travelStyles.");
    process.exit(1);
  }

  let updated = 0;
  const places = (remoteCatalog.places ?? []).map((place) => {
    const slug = String(place.slug ?? "").trim();
    const tags = THEME_TAGS_BY_SLUG[slug];
    if (!tags) return place;
    const themes = normalizePlaceThemes(tags, validNames);
    if (!themes.length) return place;
    updated += 1;
    return { ...place, themes };
  });

  await adminFetch("/catalog", token, {
    method: "PUT",
    body: JSON.stringify({
      places,
      travelStyles: remoteCatalog.travelStyles,
      durations: remoteCatalog.durations,
    }),
  });

  console.log(`Tagged ${updated} package(s) in remote catalog.`);
  for (const place of places) {
    if (place.themes?.length) {
      console.log(`  ${place.slug}: ${place.themes.join(", ")}`);
    }
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});

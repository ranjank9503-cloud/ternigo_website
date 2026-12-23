#!/usr/bin/env node
/**
 * Seed sample Europe into production Postgres via Admin API (no local DATABASE_URL).
 *
 *   cd backend
 *   npm run seed:sample-europe:api
 */
import dotenv from "dotenv";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

const dataDir = join(backendRoot, "data");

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

  const catalogFile = JSON.parse(readFileSync(join(dataDir, "catalog.json"), "utf8"));
  const templatesFile = JSON.parse(readFileSync(join(dataDir, "itinerary-templates.json"), "utf8"));
  const libraryFile = JSON.parse(readFileSync(join(dataDir, "itinerary-library.json"), "utf8"));
  const europeTemplate = templatesFile.europe;
  if (!europeTemplate?.days) {
    console.error("Missing europe template in itinerary-templates.json");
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
    console.error(loginData.error || "Admin login failed. Check credentials match production.");
    process.exit(1);
  }
  const token = loginData.token;

  const remoteCatalog = await adminFetch("/catalog", token);
  const places = [...(remoteCatalog.places || [])];
  const europePlace = catalogFile.places.find((p) => p.slug === "europe");
  const idx = places.findIndex((p) => p.slug === "europe");
  if (europePlace) {
    if (idx >= 0) places[idx] = europePlace;
    else places.push(europePlace);
  }

  await adminFetch("/catalog", token, {
    method: "PUT",
    body: JSON.stringify({
      places,
      travelStyles: remoteCatalog.travelStyles || catalogFile.travelStyles,
      durations: remoteCatalog.durations || catalogFile.durations,
    }),
  });
  console.log("Updated catalog (europe package).");

  await adminFetch("/itineraries/europe", token, {
    method: "PUT",
    body: JSON.stringify(europeTemplate),
  });
  console.log("Updated itinerary template (europe).");

  const remoteLibrary = await adminFetch("/itinerary-library", token);
  const byId = new Map((remoteLibrary.items || []).map((item) => [item.id, item]));
  for (const item of libraryFile.items || []) {
    byId.set(item.id, item);
  }
  await adminFetch("/itinerary-library", token, {
    method: "PUT",
    body: JSON.stringify({ items: [...byId.values()] }),
  });
  console.log(`Merged ${libraryFile.items?.length ?? 0} library items from data file.`);

  console.log("");
  console.log("Done. Open /book/europe — duration “5 days” → Continue to itinerary.");
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});

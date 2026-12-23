#!/usr/bin/env node
/**
 * Seed Amazing Sri Lanka 6N/7D on production (properties, library, catalog, itinerary).
 *
 *   cd backend
 *   SEED_API_URL=https://ternigo-api-one.vercel.app npm run seed:sri-lanka-amazing:api
 */
import dotenv from "dotenv";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  amazingSriLankaCatalogPlace,
  amazingSriLankaLibraryItems,
  amazingSriLankaProperties,
  amazingSriLankaTemplate,
} from "./sri-lanka-amazing-data.mjs";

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

function mergeBySlug(existing, incoming, key = "slug") {
  const map = new Map();
  for (const row of existing ?? []) {
    const k = String(row[key] ?? "").trim();
    if (k) map.set(k, row);
  }
  for (const row of incoming) {
    const k = String(row[key] ?? "").trim();
    if (k) map.set(k, { ...map.get(k), ...row });
  }
  return [...map.values()];
}

function mergeLibraryById(existing, incoming) {
  const map = new Map();
  for (const item of existing ?? []) {
    if (item?.id) map.set(item.id, item);
  }
  for (const item of incoming) {
    map.set(item.id, { ...map.get(item.id), ...item });
  }
  return [...map.values()];
}

function writeLocalDataFiles() {
  const dataDir = join(backendRoot, "data");
  const propsPath = join(dataDir, "property-profiles.json");
  const propsDoc = JSON.parse(readFileSync(propsPath, "utf8"));
  propsDoc.properties = mergeBySlug(propsDoc.properties, amazingSriLankaProperties);
  writeFileSync(propsPath, `${JSON.stringify(propsDoc, null, 2)}\n`);

  const libPath = join(dataDir, "itinerary-library.json");
  const libDoc = JSON.parse(readFileSync(libPath, "utf8"));
  libDoc.items = mergeLibraryById(libDoc.items, amazingSriLankaLibraryItems);
  writeFileSync(libPath, `${JSON.stringify(libDoc, null, 2)}\n`);

  const templatesPath = join(dataDir, "itinerary-templates.json");
  const templates = JSON.parse(readFileSync(templatesPath, "utf8"));
  templates["sri-lanka"] = amazingSriLankaTemplate;
  writeFileSync(templatesPath, `${JSON.stringify(templates, null, 2)}\n`);

  const catalogPath = join(dataDir, "catalog.json");
  const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
  const cIdx = catalog.places.findIndex((p) => p.slug === "sri-lanka");
  if (cIdx >= 0) catalog.places[cIdx] = { ...catalog.places[cIdx], ...amazingSriLankaCatalogPlace };
  writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);

  console.log("Wrote local data files (property-profiles, library, templates, catalog).");
}

async function main() {
  if (!username || !password) {
    console.error("Set ADMIN_USERNAME and ADMIN_PASSWORD in backend/.env (same as production API).");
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
    console.error(loginData.error || "Admin login failed.");
    process.exit(1);
  }
  const token = loginData.token;

  const remoteProps = await adminFetch("/property-profiles", token);
  const mergedProps = mergeBySlug(remoteProps.properties, amazingSriLankaProperties);
  await adminFetch("/property-profiles", token, {
    method: "PUT",
    body: JSON.stringify({ properties: mergedProps }),
  });
  console.log(`Property profiles: ${amazingSriLankaProperties.length} Amazing Sri Lanka hotels merged (${mergedProps.length} total).`);

  const remoteLib = await adminFetch("/itinerary-library", token);
  await adminFetch("/itinerary-library", token, {
    method: "PATCH",
    body: JSON.stringify({ items: amazingSriLankaLibraryItems }),
  });
  console.log(`Itinerary library: patched ${amazingSriLankaLibraryItems.length} activities.`);

  const catalogFile = JSON.parse(readFileSync(join(backendRoot, "data", "catalog.json"), "utf8"));
  const remoteCatalog = await adminFetch("/catalog", token);
  const places = [...(remoteCatalog.places || [])];
  const idx = places.findIndex((p) => p.slug === "sri-lanka");
  const place = { ...(idx >= 0 ? places[idx] : {}), ...amazingSriLankaCatalogPlace };
  if (idx >= 0) places[idx] = place;
  else places.push(place);

  await adminFetch("/catalog", token, {
    method: "PUT",
    body: JSON.stringify({
      places,
      travelStyles: remoteCatalog.travelStyles || catalogFile.travelStyles,
      durations: remoteCatalog.durations || catalogFile.durations,
    }),
  });
  console.log("Catalog: updated sri-lanka package.");

  await adminFetch("/itineraries/sri-lanka", token, {
    method: "PUT",
    body: JSON.stringify(amazingSriLankaTemplate),
  });
  console.log("Itinerary template: sri-lanka (7 days).");

  const destProfiles = await adminFetch("/destination-profiles", token);
  const destinations = [...(destProfiles.destinations || [])];
  const dIdx = destinations.findIndex((d) => d.slug === "sri-lanka");
  if (dIdx >= 0) {
    const slugs = new Set([
      ...(destinations[dIdx].relatedItinerarySlugs || []),
      "sri-lanka",
    ]);
    destinations[dIdx] = {
      ...destinations[dIdx],
      relatedItinerarySlugs: [...slugs],
    };
    await adminFetch("/destination-profiles", token, {
      method: "PUT",
      body: JSON.stringify({ destinations }),
    });
    console.log("Destination profile: linked sri-lanka package.");
  }

  console.log("");
  console.log(`Done. Open /book/sri-lanka (${API_BASE.replace("/api", "")} web app).`);
}

if (process.argv.includes("--write-local")) {
  writeLocalDataFiles();
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});

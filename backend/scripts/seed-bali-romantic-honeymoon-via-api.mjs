#!/usr/bin/env node
/**
 * Seed Bali Romantic Honeymoon on production:
 * property profiles, catalog, itinerary (live:false).
 *
 *   cd backend
 *   npm run seed:bali-romantic-honeymoon:api
 */
import dotenv from "dotenv";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  SLUG,
  baliRomanticHoneymoonCatalogPlace,
  baliRomanticHoneymoonProperties,
  baliRomanticHoneymoonTemplate,
} from "./bali-romantic-honeymoon-data.mjs";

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

function writeLocalDataFiles() {
  const dataDir = join(backendRoot, "data");

  const propsPath = join(dataDir, "property-profiles.json");
  const propsDoc = JSON.parse(readFileSync(propsPath, "utf8"));
  propsDoc.properties = mergeBySlug(propsDoc.properties, baliRomanticHoneymoonProperties);
  writeFileSync(propsPath, `${JSON.stringify(propsDoc, null, 2)}\n`);

  const templatesPath = join(dataDir, "itinerary-templates.json");
  const templates = JSON.parse(readFileSync(templatesPath, "utf8"));
  templates[SLUG] = baliRomanticHoneymoonTemplate;
  writeFileSync(templatesPath, `${JSON.stringify(templates, null, 2)}\n`);

  const catalogPath = join(dataDir, "catalog.json");
  const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
  const idx = catalog.places.findIndex((p) => p.slug === SLUG);
  if (idx >= 0) catalog.places[idx] = { ...catalog.places[idx], ...baliRomanticHoneymoonCatalogPlace };
  else catalog.places.push(baliRomanticHoneymoonCatalogPlace);
  writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);

  console.log(
    "Updated local property-profiles, itinerary-templates, catalog.",
  );
}

async function main() {
  if (!username || !password) {
    console.error("Set ADMIN_USERNAME and ADMIN_PASSWORD in backend/.env (same as production API).");
    process.exit(1);
  }

  console.log(`API: ${API_BASE}`);
  console.log(`Package slug: ${SLUG} (live: false — hidden from home)`);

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
  const mergedProps = mergeBySlug(remoteProps.properties, baliRomanticHoneymoonProperties);
  await adminFetch("/property-profiles", token, {
    method: "PUT",
    body: JSON.stringify({ properties: mergedProps }),
  });
  console.log(
    `Property profiles: ${baliRomanticHoneymoonProperties.length} PDF hotels merged (${mergedProps.length} total).`,
  );

  const remoteCatalog = await adminFetch("/catalog", token);
  const places = [...(remoteCatalog.places || [])];
  const idx = places.findIndex((p) => p.slug === SLUG);
  if (idx >= 0) {
    places[idx] = { ...places[idx], ...baliRomanticHoneymoonCatalogPlace };
  } else {
    places.push(baliRomanticHoneymoonCatalogPlace);
  }

  await adminFetch("/catalog", token, {
    method: "PUT",
    body: JSON.stringify({
      places,
      travelStyles: remoteCatalog.travelStyles || [],
      durations: remoteCatalog.durations || [],
    }),
  });
  console.log("Updated production catalog.");

  await adminFetch(`/itineraries/${SLUG}`, token, {
    method: "PUT",
    body: JSON.stringify(baliRomanticHoneymoonTemplate),
  });
  console.log("Updated production itinerary template (PDF match: Ubud 3 · Gili 2 · Kuta 5).");

  try {
    const destProfiles = await adminFetch("/destination-profiles", token);
    const destinations = [...(destProfiles.destinations || [])];
    const dIdx = destinations.findIndex((d) => d.slug === "bali");
    if (dIdx >= 0) {
      const slugs = new Set([...(destinations[dIdx].relatedItinerarySlugs || []), SLUG]);
      destinations[dIdx] = {
        ...destinations[dIdx],
        relatedItinerarySlugs: [...slugs],
      };
      await adminFetch("/destination-profiles", token, {
        method: "PUT",
        body: JSON.stringify({ destinations }),
      });
      console.log("Destination profile: linked bali-romantic-honeymoon on bali.");
    }
  } catch (err) {
    console.warn("Destination profile link skipped:", err.message || err);
  }

  writeLocalDataFiles();

  console.log("");
  console.log("Done.");
  console.log(`  Stays: /admin/stays (freddies-villas-ubud, hotel-ombak-sunset-gili, …)`);
  console.log(`  Package: /admin/packages/v2/${SLUG}`);
  console.log("  Public home: still hidden until catalog live: true.");
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});

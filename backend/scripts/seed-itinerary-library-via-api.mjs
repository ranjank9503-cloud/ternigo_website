#!/usr/bin/env node
/**
 * Push full itinerary library from backend/data/itinerary-library.json to the API.
 *
 *   cd backend
 *   npm run seed:library:api -- --username YOUR_USER --password YOUR_PASS
 *
 * Or inline env (same shell line):
 *   ADMIN_USERNAME=YOUR_USER ADMIN_PASSWORD=YOUR_PASS npm run seed:library:api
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

/** Stay under Express/Vercel ~100 KB JSON body limits on older deployments. */
const MAX_BATCH_BYTES = Number(process.env.SEED_LIBRARY_BATCH_BYTES || 90_000);

function wrapFetchError(err, url) {
  const code = err?.cause?.code || err?.code;
  if (code === "ECONNREFUSED" || err?.message === "fetch failed") {
    return new Error(
      `Cannot reach API at ${url}\n` +
        "  • Start local API: cd backend && npm run dev\n" +
        "  • Or seed production: SEED_API_URL=https://ternigo-api-one.vercel.app npm run seed:library:api -- -u USER -p PASS",
    );
  }
  return err;
}

function cliCredentials() {
  const argv = process.argv.slice(2);
  let username = "";
  let password = "";
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--username" || arg === "-u") {
      username = String(argv[i + 1] ?? "").trim();
      i += 1;
      continue;
    }
    if (arg === "--password" || arg === "-p") {
      password = String(argv[i + 1] ?? "").trim();
      i += 1;
      continue;
    }
    if (arg.startsWith("--username=")) {
      username = arg.slice("--username=".length).trim();
      continue;
    }
    if (arg.startsWith("--password=")) {
      password = arg.slice("--password=".length).trim();
    }
  }
  return { username, password };
}

const cli = cliCredentials();
const username = cli.username || process.env.ADMIN_USERNAME?.trim();
const password = cli.password || process.env.ADMIN_PASSWORD?.trim();
const dataDir = join(backendRoot, "data");

async function adminFetch(path, token, init) {
  let res;
  try {
    res = await fetch(`${API_BASE}/api/admin${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(init?.headers ?? {}),
      },
    });
  } catch (err) {
    throw wrapFetchError(err, API_BASE);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = typeof data.error === "string" ? data.error : `HTTP ${res.status} ${path}`;
    const err = new Error(detail);
    err.status = res.status;
    throw err;
  }
  return data;
}

function chunkItemsByPayloadSize(items, maxBytes) {
  const batches = [];
  let current = [];

  for (const item of items) {
    const candidate = [...current, item];
    const size = JSON.stringify({ items: candidate }).length;
    if (size > maxBytes && current.length > 0) {
      batches.push(current);
      current = [item];
      continue;
    }
    current = candidate;
  }
  if (current.length) batches.push(current);
  return batches;
}

async function uploadLibraryBatched(token, items) {
  const batches = chunkItemsByPayloadSize(items, MAX_BATCH_BYTES);
  console.log(`Batched upload: ${batches.length} PATCH request(s), max ~${Math.round(MAX_BATCH_BYTES / 1024)} KB each`);

  try {
    await adminFetch("/itinerary-library", token, {
      method: "PATCH",
      body: JSON.stringify({ replace: true, items: [] }),
    });
  } catch (err) {
    if (err.status === 404) {
      throw new Error(
        "API does not support PATCH /itinerary-library yet. Deploy the latest backend (npm run deploy in backend/), then retry.",
      );
    }
    throw err;
  }

  for (let i = 0; i < batches.length; i += 1) {
    const batch = batches[i];
    const body = JSON.stringify({ items: batch });
    const kb = Math.round(body.length / 1024);
    console.log(`  batch ${i + 1}/${batches.length}: ${batch.length} items (${kb} KB)`);
    await adminFetch("/itinerary-library", token, {
      method: "PATCH",
      body,
    });
  }
}

async function uploadLibrary(token, items) {
  const payload = JSON.stringify({ items });
  const payloadKb = Math.round(payload.length / 1024);

  if (payload.length <= MAX_BATCH_BYTES) {
    await adminFetch("/itinerary-library", token, {
      method: "PUT",
      body: payload,
    });
    return { mode: "put", payloadKb };
  }

  try {
    await adminFetch("/itinerary-library", token, {
      method: "PUT",
      body: payload,
    });
    return { mode: "put", payloadKb };
  } catch (err) {
    if (err.status !== 413) throw err;
  }

  console.log(`Full payload ${payloadKb} KB exceeds limit — using batched PATCH…`);
  await uploadLibraryBatched(token, items);
  return { mode: "patch", payloadKb };
}

async function main() {
  if (!username || !password) {
    console.error(
      "Admin credentials required. Use either:\n" +
        "  npm run seed:library:api -- --username USER --password PASS\n" +
        "  ADMIN_USERNAME=USER ADMIN_PASSWORD=PASS npm run seed:library:api",
    );
    process.exit(1);
  }

  const libraryFile = JSON.parse(readFileSync(join(dataDir, "itinerary-library.json"), "utf8"));
  const items = libraryFile.items ?? [];
  const count = items.length;
  if (!count) {
    console.error("No items in itinerary-library.json — run: node scripts/generate-itinerary-library.mjs");
    process.exit(1);
  }

  console.log(`API: ${API_BASE}`);
  console.log(`Uploading ${count} library items…`);

  let loginRes;
  try {
    loginRes = await fetch(`${API_BASE}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
  } catch (err) {
    throw wrapFetchError(err, API_BASE);
  }
  const loginData = await loginRes.json().catch(() => ({}));
  if (!loginRes.ok || !loginData.token) {
    console.error(loginData.error || "Admin login failed.");
    process.exit(1);
  }

  const result = await uploadLibrary(loginData.token, items);
  if (result.mode === "put") {
    console.log(`Uploaded in one request (${result.payloadKb} KB).`);
  }

  console.log("Done. Refresh Admin → Itinerary library or reopen package editor.");
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});

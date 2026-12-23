#!/usr/bin/env node
/**
 * Push property-profiles.json to admin API (merge-safe for Bali block in file).
 *
 *   cd backend
 *   npm run seed:bali-properties
 *   ADMIN_USERNAME=... ADMIN_PASSWORD=... npm run seed:bali-properties:api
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
  "http://localhost:4000";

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
    }
  }
  return {
    username: username || process.env.ADMIN_USERNAME?.trim() || "",
    password: password || process.env.ADMIN_PASSWORD?.trim() || "",
  };
}

async function main() {
  const { username, password } = cliCredentials();
  if (!username || !password) {
    console.error("Set ADMIN_USERNAME and ADMIN_PASSWORD (or -u / -p).");
    process.exit(1);
  }

  const profilesPath = join(backendRoot, "data", "property-profiles.json");
  const payload = JSON.parse(readFileSync(profilesPath, "utf8"));

  const loginRes = await fetch(`${API_BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const loginData = await loginRes.json().catch(() => ({}));
  if (!loginRes.ok) {
    console.error("Login failed:", loginData.error || loginRes.status);
    process.exit(1);
  }

  const putRes = await fetch(`${API_BASE}/api/admin/property-profiles`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${loginData.token}`,
    },
    body: JSON.stringify(payload),
  });
  const putData = await putRes.json().catch(() => ({}));
  if (!putRes.ok) {
    console.error("Save failed:", putData.error || putRes.status);
    process.exit(1);
  }

  console.log(`Synced ${putData.properties?.length ?? 0} properties to ${API_BASE}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

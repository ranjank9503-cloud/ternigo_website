#!/usr/bin/env node
/**
 * Merge destination-profiles.json (major attraction images) into admin API data.
 *
 *   cd backend
 *   ADMIN_USERNAME=... ADMIN_PASSWORD=... npm run seed:destination-profiles:api
 */
import dotenv from "dotenv";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isRemovedUnsplashRef } from "../src/unsplashMedia.js";

const backendRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: join(backendRoot, ".env") });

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

function needsImagePatch(stored) {
  const value = String(stored ?? "").trim();
  if (!value) return true;
  return isRemovedUnsplashRef(value);
}

function mergeMajorAttractions(remoteList, localList) {
  const localByName = new Map((localList ?? []).map((item) => [item.name, item]));
  const remote = Array.isArray(remoteList) ? remoteList : [];

  if (remote.length === 0 && localList?.length) {
    return localList;
  }

  return remote.map((item) => {
    const local = localByName.get(item.name);
    if (!local?.image) return item;
    if (!needsImagePatch(item.image)) return item;
    return { ...item, image: local.image };
  });
}

function mergeDestination(remote, local) {
  if (!local) return remote;
  return {
    ...remote,
    majorAttractions: mergeMajorAttractions(remote.majorAttractions, local.majorAttractions),
  };
}

async function main() {
  const { username, password } = cliCredentials();
  if (!username || !password) {
    console.error("Set ADMIN_USERNAME and ADMIN_PASSWORD (or -u / -p).");
    process.exit(1);
  }

  const filePath = join(backendRoot, "data", "destination-profiles.json");
  const fileDoc = JSON.parse(readFileSync(filePath, "utf8"));
  const localBySlug = new Map((fileDoc.destinations ?? []).map((d) => [d.slug, d]));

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

  const getRes = await fetch(`${API_BASE}/api/admin/destination-profiles`, {
    headers: { Authorization: `Bearer ${loginData.token}` },
  });
  const remoteDoc = await getRes.json().catch(() => ({}));
  if (!getRes.ok) {
    console.error("Load failed:", remoteDoc.error || getRes.status);
    process.exit(1);
  }

  const merged = {
    destinations: (remoteDoc.destinations ?? []).map((remote) =>
      mergeDestination(remote, localBySlug.get(remote.slug)),
    ),
  };

  const putRes = await fetch(`${API_BASE}/api/admin/destination-profiles`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${loginData.token}`,
    },
    body: JSON.stringify(merged),
  });
  const putData = await putRes.json().catch(() => ({}));
  if (!putRes.ok) {
    console.error("Save failed:", putData.error || putRes.status);
    process.exit(1);
  }

  const bali = putData.destinations?.find((d) => d.slug === "bali");
  console.log(
    `Saved ${putData.destinations?.length ?? 0} destinations. Bali attractions with images:`,
    (bali?.majorAttractions ?? []).filter((a) => a.image).map((a) => a.name).join(", ") || "(none)",
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

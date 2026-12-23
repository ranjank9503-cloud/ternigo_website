#!/usr/bin/env node
/** Print admin JWT for prod (stdout only). Used by run-prod-skip-closure.mjs */
import dotenv from "dotenv";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const backendRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: join(backendRoot, ".env") });
const localEnv = join(backendRoot, ".env.local");
if (existsSync(localEnv)) {
  const local = dotenv.parse(readFileSync(localEnv, "utf8"));
  for (const [key, value] of Object.entries(local)) {
    if (value === "[SENSITIVE]" || !String(value).trim()) continue;
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

const API = (
  process.env.SMOKE_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://terningo-api-one.vercel.app"
).replace(/\/$/, "");

const username = process.argv[2]?.trim() || process.env.ADMIN_USERNAME?.trim() || "";
const password = process.argv[3]?.trim() || process.env.ADMIN_PASSWORD?.trim() || "";
if (!username || !password) process.exit(2);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ready() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`${API}/health`);
      const text = await res.text();
      if (res.status === 404 && text.includes("DEPLOYMENT_NOT_FOUND")) {
        await sleep(2000);
        continue;
      }
      if (res.ok) return true;
    } catch {
      await sleep(2000);
    }
  }
  return false;
}

if (!(await ready())) {
  process.stderr.write("API not reachable (health)\n");
  process.exit(1);
}

for (let i = 0; i < 40; i += 1) {
  try {
    const res = await fetch(`${API}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const text = await res.text();
    if (res.status === 404 && text.includes("DEPLOYMENT_NOT_FOUND")) {
      await sleep(2000);
      continue;
    }
    const data = text ? JSON.parse(text) : {};
    if (res.ok && data.token) {
      process.stdout.write(data.token);
      process.exit(0);
    }
    process.stderr.write(`login ${res.status} ${data.error || text.slice(0, 120)}\n`);
    process.exit(1);
  } catch (err) {
    if (i === 39) {
      process.stderr.write(`${err?.message ?? err}\n`);
      process.exit(1);
    }
    await sleep(2000);
  }
}
process.exit(1);
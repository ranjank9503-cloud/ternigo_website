#!/usr/bin/env node
/**
 * Ensure prod e2e_crm_* users have expected crmRole (for TC-107/108).
 * Requires ADMIN_USERNAME/PASSWORD (super-admin) in backend/.env
 */
import dotenv from "dotenv";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const backendRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: join(backendRoot, ".env") });

const API = (
  process.env.SMOKE_API_URL || "https://terningo-api-one.vercel.app"
).replace(/\/$/, "");

const SPECS = [
  { username: "e2e_crm_te", crmRole: "travel_expert", displayName: "E2E Travel Expert" },
  { username: "e2e_crm_lqe", crmRole: "lqe", displayName: "E2E LQE" },
  { username: "e2e_crm_tl", crmRole: "team_lead", displayName: "E2E Team Lead" },
];

const adminUser = process.env.ADMIN_USERNAME?.trim();
const adminPass = process.env.ADMIN_PASSWORD?.trim();
if (!adminUser || !adminPass) {
  console.error("Set ADMIN_USERNAME and ADMIN_PASSWORD in backend/.env");
  process.exit(1);
}

async function fetchRetry(url, options, tries = 20) {
  let last;
  for (let i = 0; i < tries; i += 1) {
    try {
      last = await fetch(url, options);
      const text = await last.text();
      let looksMissing = false;
      try {
        const j = JSON.parse(text);
        looksMissing = j?.code === "404" && String(j?.message ?? "").includes("deployment");
      } catch {
        looksMissing = text.includes("DEPLOYMENT_NOT_FOUND");
      }
      if (!looksMissing && last.status !== 404) {
        return { res: last, text };
      }
      if (!looksMissing && last.status === 404) {
        return { res: last, text };
      }
    } catch (err) {
      last = null;
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error("fetch failed after retries");
}

async function fetchJson(path, { method = "GET", token, body } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const { res, text } = await fetchRetry(`${API}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try {
    data = JSON.parse(text || "{}");
  } catch {
    data = { raw: text?.slice?.(0, 120) };
  }
  return { res, data };
}

const login = await fetchJson("/api/admin/login", {
  method: "POST",
  body: { username: adminUser, password: adminPass },
});
if (!login.res.ok || !login.data.token) {
  console.error("Admin login failed", login.data.error || login.res.status);
  process.exit(1);
}
const token = login.data.token;

const list = await fetchJson("/api/admin/users", { token });
if (!list.res.ok) {
  console.error("List users failed", list.res.status);
  process.exit(1);
}

for (const spec of SPECS) {
  const user = list.data.users?.find((u) => u.username === spec.username);
  if (!user) {
    console.warn(`${spec.username}: missing — create via browser matrix first`);
    continue;
  }
  const perms = new Set(user.permissions || []);
  perms.add("crm");
  const patch = {};
  if (user.crmRole !== spec.crmRole) patch.crmRole = spec.crmRole;
  if (!perms.has("crm") || (user.permissions || []).length !== perms.size) {
    patch.permissions = [...perms];
  }
  if (Object.keys(patch).length === 0) {
    console.log(`${spec.username}: ok (${user.crmRole})`);
    continue;
  }
  const up = await fetchJson(`/api/admin/users/${user.id}`, {
    method: "PATCH",
    token,
    body: patch,
  });
  if (!up.res.ok) {
    console.error(`${spec.username}: PATCH failed`, up.data.error || up.res.status);
    process.exit(1);
  }
  console.log(`${spec.username}: updated`, patch);
}

console.log("e2e CRM roles synced");
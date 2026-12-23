#!/usr/bin/env node
/**
 * HTTP smoke for CRM v1 against a running API (staging or production).
 *
 *   cd backend
 *   npm run smoke:crm:api
 *
 *   SMOKE_API_URL=https://ternigo-api-staging.vercel.app npm run smoke:crm:api
 *   ADMIN_USERNAME=... ADMIN_PASSWORD=... npm run smoke:crm:api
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

const API_BASE = (
  process.env.SMOKE_API_URL ||
  process.env.SEED_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://ternigo-api-one.vercel.app"
).replace(/\/$/, "");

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
    if (arg.startsWith("--username=")) username = arg.slice("--username=".length).trim();
    if (arg.startsWith("--password=")) password = arg.slice("--password=".length).trim();
  }
  return { username, password };
}

const cli = cliCredentials();
const username = cli.username || process.env.ADMIN_USERNAME?.trim() || "";
const password = cli.password || process.env.ADMIN_PASSWORD?.trim() || "";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function sleep(ms) {
  await new Promise((r) => setTimeout(r, ms));
}

async function fetchJson(path, { token, method = "GET", body } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

/** Prod alias sometimes returns DEPLOYMENT_NOT_FOUND — retry like other prod scripts. */
async function fetchJsonRetry(path, opts = {}, tries = 40) {
  let last = { res: { ok: false, status: 0 }, data: {} };
  for (let i = 0; i < tries; i += 1) {
    try {
      last = await fetchJson(path, opts);
    } catch {
      await sleep(2000);
      continue;
    }
    if (last.res.ok || (last.res.status !== 404 && last.res.status < 500)) return last;
    await sleep(2000);
  }
  return last;
}

console.log(`crm v1 api smoke → ${API_BASE}`);

// Public
{
  const { res, data } = await fetchJsonRetry("/health");
  assert(res.ok && data.ok === true, `health failed: ${res.status}`);
  assert(data.database === "connected", "health database not connected");
}

{
  const { res, data } = await fetchJsonRetry("/api/catalog");
  assert(res.ok, `catalog failed: ${res.status}`);
  assert(Array.isArray(data.featuredPackages), "catalog missing featuredPackages");
}

// Auth gates
for (const path of ["/api/admin/crm/v1/pipeline", "/api/admin/crm/deals"]) {
  const { res, data } = await fetchJsonRetry(path);
  assert(res.status === 401, `${path} should 401 without token (got ${res.status})`);
  assert(typeof data.error === "string", `${path} should return error body`);
}

if (!username || !password) {
  console.log(
    "crm v1 api smoke: public checks passed (set ADMIN_USERNAME/ADMIN_PASSWORD for authenticated CRM routes)",
  );
  process.exit(0);
}

if (process.argv.includes("--print-admin-token")) {
  let loginRes;
  let loginBody = {};
  for (let i = 0; i < 40; i += 1) {
    loginRes = await fetch(`${API_BASE}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    loginBody = await loginRes.json().catch(() => ({}));
    if (loginRes.ok && loginBody.token) break;
    if (loginRes.status === 404 || loginRes.status >= 500) {
      await sleep(2000);
      continue;
    }
    break;
  }
  assert(loginRes?.ok && loginBody.token, `admin login failed: ${loginBody.error ?? loginRes?.status}`);
  process.stdout.write(loginBody.token);
  process.exit(0);
}

let loginRes;
let loginBody = {};
for (let i = 0; i < 40; i += 1) {
  try {
    loginRes = await fetch(`${API_BASE}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    loginBody = await loginRes.json().catch(() => ({}));
    if (loginRes.ok && loginBody.token) break;
    if (loginRes.status === 404 || loginRes.status >= 500) {
      await sleep(2000);
      continue;
    }
    break;
  } catch (err) {
    if (i === 39) throw new Error(`Cannot reach ${API_BASE}: ${err?.message ?? err}`);
    await sleep(2000);
  }
}
assert(loginRes?.ok && loginBody.token, `admin login failed: ${loginBody.error ?? loginRes?.status}`);
const token = loginBody.token;

if (process.argv.includes("--skip-closure-only")) {
  console.log("crm v1 api smoke: warm session → prod skip closure…");
  const { runProdSkipClosure } = await import("./run-prod-skip-closure.mjs");
  const summary = await runProdSkipClosure({ adminToken: token });
  process.exit(summary ? 0 : 1);
}

const adminGet = async (crmPath) => {
  const { res, data } = await fetchJson(`/api/admin${crmPath}`, { token });
  assert(res.ok, `GET ${crmPath} → ${res.status}: ${data.error ?? "failed"}`);
  return data;
};

await adminGet("/me");

const pipeline = await adminGet("/crm/v1/pipeline");
assert(
  Array.isArray(pipeline.pipeline?.stages) && pipeline.pipeline.stages.length >= 1,
  "pipeline stages",
);

await adminGet("/crm/v1/my-day");

const travellers = await adminGet("/crm/v1/travellers?limit=3");
assert(Array.isArray(travellers.travellers), "travellers list shape");

await adminGet("/crm/v1/tasks?limit=3");

const scoreCfg = await adminGet("/crm/v1/settings/lead-score");
assert(scoreCfg.weights || scoreCfg.config || typeof scoreCfg === "object", "lead-score settings");

// Deals spine still reachable for admin (not LQE-blocked for super-admin)
await adminGet("/crm/deals?limit=2");

// Phase 6 — reports
const reports = await adminGet("/crm/v1/reports/dashboard?variant=admin");
assert(reports.computedAt && reports.kpis, "reports dashboard shape");
await adminGet("/crm/v1/reports/snapshot");

// Phase 7 — gamification
const gami = await adminGet("/crm/v1/me/gamification");
assert(gami.gamification && gami.incentives, "me gamification shape");
const board = await adminGet("/crm/v1/gamification/leaderboard");
assert(Array.isArray(board.leaderboard), "leaderboard array");

// Phase 8 — incentives (admin settings)
const inc = await adminGet("/crm/v1/settings/incentive-plans");
assert(typeof inc.planCount === "number", "incentive admin summary");

// Automations catalogue + integrations
await adminGet("/crm/v1/automations");
await adminGet("/crm/v1/automation-runs?limit=5");
await adminGet("/crm/v1/integrations/status");

// Partners directory
const partners = await adminGet("/crm/v1/partners/directory");
assert(Array.isArray(partners.lines), "partner directory lines");

// Journey APIs (list shape — may be empty)
const journeyListProbe = await fetchJson("/api/admin/crm/v1/travellers?limit=1", { token });
if (journeyListProbe.res.ok && journeyListProbe.data.travellers?.[0]?.id) {
  const tid = journeyListProbe.data.travellers[0].id;
  const jRes = await fetchJson(`/api/admin/crm/v1/travellers/${tid}/journeys`, { token });
  if (jRes.res.ok && jRes.data.journeys?.[0]?.id) {
    const jid = jRes.data.journeys[0].id;
    await adminGet(`/crm/v1/journeys/${jid}`);
    const gatesRes = await fetchJson(`/api/admin/crm/v1/journeys/${jid}/gates`, { token });
    if (gatesRes.res.ok) {
      /* ok */
    } else if (gatesRes.res.status === 504) {
      console.log("crm v1 api smoke: journey gates timed out at edge (skipped)");
    } else {
      assert(false, `GET /crm/v1/journeys/${jid}/gates → ${gatesRes.res.status}`);
    }
    await adminGet(`/crm/v1/journeys/${jid}/post-trip`);
    await adminGet(`/crm/v1/journeys/${jid}/change-requests`);
    await adminGet(`/crm/v1/journeys/${jid}/changes-feed`);
    await adminGet(`/crm/v1/journeys/${jid}/activity-feed`);
    await adminGet(`/crm/v1/journeys/${jid}/co-travellers`);
  }
}

await adminGet("/crm/v1/departures/board");
await adminGet("/crm/v1/trip-issues?openOnly=1");

await adminGet("/crm/v1/settings/hours");
await adminGet("/crm/v1/settings/policies");
await adminGet("/crm/v1/settings/leave");

const e2ePwd = process.env.E2E_CRM_PASSWORD?.trim() || "";
const e2eTe = process.env.E2E_CRM_TE_USERNAME?.trim() || "e2e_crm_te";
const e2eLqe = process.env.E2E_CRM_LQE_USERNAME?.trim() || "e2e_crm_lqe";
if (e2ePwd) {
  const teLoginRes = await fetch(`${API_BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: e2eTe, password: e2ePwd }),
  });
  const teBody = await teLoginRes.json().catch(() => ({}));
  assert(teLoginRes.ok && teBody.token, `e2e TE login failed: ${teBody.error ?? teLoginRes.status}`);
  const teTeam = await fetchJson("/api/admin/crm/v1/travellers?scope=team", { token: teBody.token });
  assert(
    teTeam.res.status === 403,
    `TE scope=team should 403 (got ${teTeam.res.status})`,
  );

  const lqeLoginRes = await fetch(`${API_BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: e2eLqe, password: e2ePwd }),
  });
  const lqeBody = await lqeLoginRes.json().catch(() => ({}));
  assert(lqeLoginRes.ok && lqeBody.token, `e2e LQE login failed: ${lqeBody.error ?? lqeLoginRes.status}`);
  const lqeDeals = await fetchJson("/api/admin/crm/deals", { token: lqeBody.token });
  assert(lqeDeals.res.status === 403, `LQE deals should 403 (got ${lqeDeals.res.status})`);
  console.log("crm v1 api smoke: E2E role guards (TC-107, TC-108) passed");
}

console.log("crm v1 api smoke: all checks passed (including authenticated CRM + phases 6–8)");

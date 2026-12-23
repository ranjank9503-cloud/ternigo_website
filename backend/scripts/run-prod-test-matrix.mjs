#!/usr/bin/env node
/**
 * Execute prod API checks for CRM_V1_PROD_TEST_CASES.csv (automated rows).
 * Usage: cd backend && node scripts/run-prod-test-matrix.mjs
 */
import dotenv from "dotenv";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const backendRoot = join(root, "backend");
dotenv.config({ path: join(backendRoot, ".env") });

const results = {};
const runDate = new Date().toISOString().slice(0, 10);
const tester = "cursor-agent";

function set(id, status, notes = "") {
  results[id] = { pass_fail: status, tester, notes };
}

// Regression + incentives (local)
for (const [id, script] of [
  ["TC-006", "smoke-crm-v1-regression.mjs"],
  ["TC-008", "smoke-incentive-acceptance.mjs"],
]) {
  const r = spawnSync("node", [join(backendRoot, "scripts", script)], {
    cwd: backendRoot,
    encoding: "utf8",
    env: { ...process.env, NODE_OPTIONS: "--dns-result-order=ipv4first" },
  });
  set(id, r.status === 0 ? "PASS" : "FAIL", r.status === 0 ? "" : (r.stderr || r.stdout).slice(0, 200));
}

const rAuto = spawnSync("node", [join(backendRoot, "scripts", "smoke-crm-auto-assign.mjs")], {
  cwd: backendRoot,
  encoding: "utf8",
});
set("TC-053", rAuto.status === 0 ? "PASS" : "FAIL");

const API_BASE = (
  process.env.SMOKE_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://terningo-api-one.vercel.app"
).replace(/\/$/, "");

const username = process.env.ADMIN_USERNAME?.trim() || "";
const password = process.env.ADMIN_PASSWORD?.trim() || "";

async function fetchWithRetry(url, options, tries = 25) {
  let last;
  for (let i = 0; i < tries; i += 1) {
    try {
      last = await fetch(url, options);
      if (last.status !== 404) return last;
    } catch (err) {
      last = { ok: false, status: 0, json: async () => ({ error: String(err?.message ?? err) }) };
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return last;
}

async function fetchJson(path, { token, method = "GET", body } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchWithRetry(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

function pass(id, ok, notes) {
  set(id, ok ? "PASS" : "FAIL", notes);
}

// TC-000–003 public
{
  const { res, data } = await fetchJson("/health");
  pass("TC-000", res.ok && data.ok === true && data.database === "connected", `status ${res.status}`);
}
{
  const { res, data } = await fetchJson("/api/catalog");
  pass("TC-001", res.ok && Array.isArray(data.featuredPackages), `status ${res.status}`);
}
for (const [id, path] of [
  ["TC-002", "/api/admin/crm/v1/pipeline"],
  ["TC-003", "/api/admin/crm/deals"],
]) {
  const { res, data } = await fetchJson(path);
  pass(id, res.status === 401 && typeof data.error === "string", `status ${res.status}`);
}

let token = "";
if (username && password) {
  const loginRes = await fetch(`${API_BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const loginBody = await loginRes.json().catch(() => ({}));
  pass("TC-004", loginRes.ok && Boolean(loginBody.token), loginBody.error || `status ${loginRes.status}`);
  token = loginBody.token || "";

  if (token) {
    const me = await fetchJson("/api/admin/me", { token });
    pass("TC-005", me.res.ok, `status ${me.res.status}`);

    const adminGet = async (id, crmPath, check) => {
      const { res, data } = await fetchJson(`/api/admin${crmPath}`, { token });
      const ok = res.ok && (check ? check(data) : true);
      pass(id, ok, ok ? "" : `${crmPath} → ${res.status} ${data.error ?? ""}`);
    };

    await adminGet("TC-117", "/crm/v1/my-day");
    await adminGet("TC-118", "/crm/v1/travellers?limit=3", (d) => Array.isArray(d.travellers));
    await adminGet("TC-119", "/crm/v1/tasks?limit=3");
    await adminGet("TC-120", "/crm/v1/pipeline", (d) => (d.pipeline?.stages?.length ?? 0) >= 1);
    await adminGet("TC-090", "/crm/v1/reports/dashboard?variant=admin", (d) => d.computedAt && d.kpis);
    await adminGet("TC-091", "/crm/v1/me/gamification", (d) => d.gamification && d.incentives);
    await adminGet("TC-092", "/crm/v1/gamification/leaderboard", (d) => Array.isArray(d.leaderboard));
    await adminGet("TC-094", "/crm/v1/settings/incentive-plans", (d) => typeof d.planCount === "number");
    await adminGet("TC-115", "/crm/v1/automations");
    await adminGet("TC-058", "/crm/v1/integrations/status");
    await adminGet("TC-116", "/crm/v1/partners/directory", (d) => Array.isArray(d.lines));
    await adminGet("TC-113", "/crm/v1/departures/board");
    await adminGet("TC-114", "/crm/v1/trip-issues?openOnly=1");
    await adminGet("TC-098", "/crm/v1/settings/hours");
    await adminGet("TC-099", "/crm/v1/settings/policies");

    const travellers = await fetchJson("/api/admin/crm/v1/travellers?limit=1", { token });
    if (travellers.res.ok && travellers.data.travellers?.[0]?.id) {
      const tid = travellers.data.travellers[0].id;
      const jRes = await fetchJson(`/api/admin/crm/v1/travellers/${tid}/journeys`, { token });
      if (jRes.res.ok && jRes.data.journeys?.[0]?.id) {
        const jid = jRes.data.journeys[0].id;
        const j = await fetchJson(`/api/admin/crm/v1/journeys/${jid}`, { token });
        const feeds =
          j.res.ok &&
          (await fetchJson(`/api/admin/crm/v1/journeys/${jid}/activity-feed`, { token })).res.ok;
        pass("TC-112", feeds, jid);
      } else {
        pass("TC-112", false, "no journey on first traveller");
      }
    } else {
      pass("TC-112", false, "no travellers");
    }
  }
  set(
    "TC-007",
    results["TC-004"]?.pass_fail === "PASS" &&
      results["TC-006"]?.pass_fail === "PASS" &&
      results["TC-008"]?.pass_fail === "PASS"
      ? "PASS"
      : "PARTIAL",
    "composite smoke:crm",
  );
} else {
  set("TC-004", "SKIP", "no ADMIN_USERNAME/PASSWORD");
  set("TC-007", "PARTIAL", "no credentials");
}

// LQE / TE security without extra users: only verify anonymous again
set("TC-107", "SKIP", "needs LQE token");
set("TC-108", "SKIP", "needs TE token without manage_team");

const outPath = join(root, "docs", "CRM_V1_PROD_TEST_RUN_API.json");
writeFileSync(outPath, JSON.stringify({ runDate, apiBase: API_BASE, results }, null, 2));
console.log(`Wrote ${outPath}`);
console.log("Summary:", Object.values(results).filter((r) => r.pass_fail === "PASS").length, "pass /", Object.keys(results).length, "rows");
#!/usr/bin/env node
/**
 * Run remaining CRM prod test cases (API portions) with retries and record failures.
 * Usage: cd backend && NODE_OPTIONS=--dns-result-order=ipv4first node scripts/run-remaining-prod-tests.mjs
 */
import dotenv from "dotenv";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const backendRoot = join(root, "backend");
dotenv.config({ path: join(backendRoot, ".env") });

const API_BASE = (
  process.env.SMOKE_API_URL ||
  "https://terningo-api-one.vercel.app"
).replace(/\/$/, "");

const username = process.env.ADMIN_USERNAME?.trim() || "";
const password = process.env.ADMIN_PASSWORD?.trim() || "";

const results = {};
const tester = "cursor-agent-run-remaining";

function set(id, status, notes = "") {
  results[id] = { pass_fail: status, tester, notes };
}

async function fetchRetry(url, options, tries = 25) {
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch(url, options);
      if (res.status !== 404) return res;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return fetch(url, options);
}

async function loginAs(user, pass) {
  const res = await fetchRetry(`${API_BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: user, password: pass }),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data.token, token: data.token, status: res.status, error: data.error };
}

async function apiGet(path, token) {
  const res = await fetchRetry(`${API_BASE}${path}`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

// Full smoke packs
for (const [id, cmd, args] of [
  ["TC-007", "npm", ["run", "smoke:crm"]],
]) {
  const r = spawnSync(cmd, args, {
    cwd: backendRoot,
    encoding: "utf8",
    env: { ...process.env, NODE_OPTIONS: "--dns-result-order=ipv4first" },
    timeout: 300_000,
  });
  set(id, r.status === 0 ? "PASS" : "FAIL", (r.stderr || r.stdout || "").slice(-300));
}

const sweep = spawnSync("node", ["scripts/smoke-api-production-sweep.mjs"], {
  cwd: backendRoot,
  encoding: "utf8",
  env: { ...process.env, NODE_OPTIONS: "--dns-result-order=ipv4first" },
  timeout: 300_000,
});
set("TC-049", sweep.status === 0 ? "PASS" : "PARTIAL", sweep.status === 0 ? "production sweep incl. deals" : sweep.stderr?.slice(0, 200) || "sweep failed");
set("TC-101", sweep.status === 0 ? "PASS" : "FAIL", "deal create via sweep");

if (!username || !password) {
  writeFileSync(join(root, "docs", "CRM_V1_PROD_TEST_RUN_REMAINING.json"), JSON.stringify({ results }, null, 2));
  console.log("No admin credentials");
  process.exit(1);
}

const adminLogin = await loginAs(username, password);
set("TC-004", adminLogin.ok ? "PASS" : "FAIL", adminLogin.error || String(adminLogin.status));

if (adminLogin.ok) {
  const token = adminLogin.token;
  const me = await apiGet("/api/admin/me", token);
  set("TC-005", me.ok ? "PASS" : "FAIL", `status ${me.status}`);

  const payroll = await apiGet("/api/admin/crm/v1/incentives/payroll-export", token);
  set("TC-096", payroll.status === 200 ? "PASS" : "FAIL", `status ${payroll.status}`);

  const usersMeta = await apiGet("/api/admin/users/meta", token);
  const usersList = await apiGet("/api/admin/users", token);
  const users = usersList.data?.users || usersList.data || [];

  const roleUsers = {
    travel_expert: null,
    lqe: null,
    team_lead: null,
  };
  if (Array.isArray(users)) {
    for (const u of users) {
      const role = u.crmRole || u.crm_role;
      if (role && roleUsers[role] === null && u.username !== username) {
        roleUsers[role] = u.username;
      }
    }
  }

  // TC-107/108 need role tokens — only if env provides passwords
  const teUser = process.env.CRM_TEST_TE_USER?.trim();
  const tePass = process.env.CRM_TEST_TE_PASSWORD?.trim();
  const lqeUser = process.env.CRM_TEST_LQE_USER?.trim();
  const lqePass = process.env.CRM_TEST_LQE_PASSWORD?.trim();

  if (lqeUser && lqePass) {
    const lqe = await loginAs(lqeUser, lqePass);
    if (lqe.ok) {
      const deals = await apiGet("/api/admin/crm/deals?limit=1", lqe.token);
      set("TC-107", deals.status === 403 ? "PASS" : "FAIL", `deals status ${deals.status}`);
    } else set("TC-107", "SKIP", "LQE login failed");
  } else {
    set("TC-107", "SKIP", "Set CRM_TEST_LQE_USER/PASSWORD in backend/.env to auto-run");
  }

  if (teUser && tePass) {
    const te = await loginAs(teUser, tePass);
    if (te.ok) {
      const teamTrav = await apiGet("/api/admin/crm/v1/travellers?scope=team&limit=1", te.token);
      set("TC-108", teamTrav.status === 403 ? "PASS" : "FAIL", `team travellers ${teamTrav.status}`);
    } else set("TC-108", "SKIP", "TE login failed");
  } else {
    set("TC-108", "SKIP", "Set CRM_TEST_TE_USER/PASSWORD (TE without manage_team)");
  }

  // Create traveller for disposition tests (TC-026 api side)
  const suffix = Date.now();
  const createTrav = await fetchRetry(`${API_BASE}/api/admin/crm/v1/travellers`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      displayName: `QA Remaining ${suffix}`,
      phoneE164: `+9199${String(suffix).slice(-8)}`,
      email: `qa-remaining-${suffix}@example.com`,
      destinationLabel: "Test",
    }),
  });
  const travBody = await createTrav.json().catch(() => ({}));
  if (createTrav.ok && travBody.traveller?.id) {
    set("TC-026", "PASS", `created ${travBody.traveller.id}`);
    const tid = travBody.traveller.id;
    const disp = await fetchRetry(`${API_BASE}/api/admin/crm/v1/travellers/${tid}/disposition`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        channel: "call",
        outcome: "connected",
        nextFollowUpAt: new Date(Date.now() + 86400000).toISOString(),
        note: "QA remaining test disposition",
      }),
    });
    set("TC-034", disp.ok ? "PASS" : "FAIL", `disposition ${disp.status}`);
  } else {
    set("TC-026", "FAIL", travBody.error || `status ${createTrav.status}`);
    set("TC-034", "SKIP", "no traveller");
  }
}

const outPath = join(root, "docs", "CRM_V1_PROD_TEST_RUN_REMAINING.json");
writeFileSync(outPath, JSON.stringify({ runDate: new Date().toISOString(), results }, null, 2));
console.log("Wrote", outPath);
console.log(JSON.stringify(results, null, 2));
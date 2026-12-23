#!/usr/bin/env node
/**
 * Broader production API sweep (public site + admin CRM spine + manual deal create).
 *   ADMIN_USERNAME=sagar ADMIN_PASSWORD=... node scripts/smoke-api-production-sweep.mjs
 */
const API = (
  process.env.SMOKE_API_URL || "https://ternigo-api-one.vercel.app"
).replace(/\/$/, "");
const USER = process.env.ADMIN_USERNAME?.trim() || "";
const PASS = process.env.ADMIN_PASSWORD?.trim() || "";

const failures = [];
const passes = [];

function record(name, ok, detail = "") {
  (ok ? passes : failures).push({ name, detail });
  const mark = ok ? "✓" : "✗";
  console.log(`${mark} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function request(path, { method = "GET", token, body, timeoutMs = 45_000, expect = [200] } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const started = Date.now();
  try {
    const res = await fetch(`${API}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = await res.json().catch(() => ({}));
    const ms = Date.now() - started;
    const ok = expect.includes(res.status);
    return {
      ok,
      ms,
      status: res.status,
      data,
      err: ok ? "" : `status ${res.status} ${data.error ?? ""}`.trim(),
    };
  } catch (err) {
    return {
      ok: false,
      ms: Date.now() - started,
      status: 0,
      data: {},
      err: err?.message ?? String(err),
    };
  }
}

console.log(`API production sweep → ${API}\n`);

const publicGets = [
  "/health",
  "/",
  "/api",
  "/api/faq",
  "/api/page-seo",
  "/api/catalog",
  "/api/destinations",
  "/api/packages",
  "/api/properties",
];
for (const p of publicGets) {
  const r = await request(p);
  record(`GET ${p}`, r.ok, r.ok ? `${r.ms}ms` : r.err);
}

const cat = await request("/api/catalog");
let pkgSlug = "4n-kuta-2n-ubud-bali";
let destSlug = "bali";
if (cat.ok && Array.isArray(cat.data.featuredPackages) && cat.data.featuredPackages[0]?.slug) {
  pkgSlug = cat.data.featuredPackages[0].slug;
}
if (cat.ok && Array.isArray(cat.data.destinations) && cat.data.destinations[0]?.slug) {
  destSlug = cat.data.destinations[0].slug;
}

for (const p of [
  `/api/destinations/${destSlug}`,
  `/api/packages/${pkgSlug}`,
  `/api/packages/${pkgSlug}/itinerary?duration=5%20-%207%20Days`,
]) {
  const r = await request(p, { expect: [200, 404] });
  record(`GET ${p.split("?")[0]}`, r.ok, `${r.status} ${r.ms}ms`);
}

for (const [name, path, body, expect] of [
  ["POST /api/bookings (invalid)", "/api/bookings", {}, [400, 422]],
  ["POST /api/journey-inquiries (invalid)", "/api/journey-inquiries", {}, [400, 422]],
]) {
  const r = await request(path, { method: "POST", body, expect, timeoutMs: 30_000 });
  record(name, r.ok, r.ok ? `${r.status} ${r.ms}ms` : r.err);
}

if (!USER || !PASS) {
  console.log("\nPublic sweep done (set ADMIN_USERNAME/ADMIN_PASSWORD for admin + deal create).");
  process.exit(failures.length ? 1 : 0);
}

const login = await request("/api/admin/login", {
  method: "POST",
  body: { username: USER, password: PASS },
  expect: [200],
});
record("POST /api/admin/login", login.ok, login.ok ? `${login.ms}ms` : login.err);
if (!login.ok) process.exit(1);
const token = login.data.token;

const adminGets = [
  "/api/admin/me",
  "/api/admin/summary",
  "/api/admin/inquiries",
  "/api/admin/crm/deals?limit=2",
  "/api/admin/crm/deals/tasks",
  "/api/admin/crm/deals/at-risk",
  "/api/admin/crm/deals/tasks/overdue-count",
  "/api/admin/crm/v1/pipeline",
  "/api/admin/crm/v1/settings/sla",
  "/api/admin/crm/v1/message-templates",
  "/api/admin/crm/v1/teams",
  "/api/admin/crm/v1/partners/roster",
  "/api/admin/crm/travelers/lookup?q=sagar",
  "/api/admin/users/meta",
];
for (const p of adminGets) {
  const r = await request(p, { token, timeoutMs: 60_000 });
  record(`GET ${p.split("?")[0]}`, r.ok, r.ok ? `${r.ms}ms` : r.err);
}

const suffix = Date.now();
const dealBody = {
  confirmDuplicate: false,
  contactName: `API Smoke ${suffix}`,
  contactEmail: `api-smoke-${suffix}@example.com`,
  contactPhone: `9${String(suffix).slice(-9)}`,
  destinationLabel: "4N Kuta & 2N Ubud",
  packageSlug: pkgSlug,
  travelStyle: "Couple / Honeymoon",
  duration: "5 - 7 Days",
  travelers: 2,
  manualSource: "phone",
};
const create = await request("/api/admin/crm/deals", {
  method: "POST",
  token,
  body: dealBody,
  expect: [201],
  timeoutMs: 90_000,
});
record(
  "POST /api/admin/crm/deals (manual lead)",
  create.ok,
  create.ok ? `${create.ms}ms dealId=${create.data.dealId ?? "?"}` : create.err,
);

if (create.ok && create.data.dealId) {
  const det = await request(`/api/admin/crm/deals/${create.data.dealId}`, { token, timeoutMs: 30_000 });
  record(`GET /api/admin/crm/deals/:id`, det.ok, det.ok ? `${det.ms}ms` : det.err);
  const trav = await request(`/api/admin/crm/v1/deals/${create.data.dealId}/traveller`, {
    token,
    timeoutMs: 60_000,
  });
  record(`GET /api/admin/crm/v1/deals/:dealId/traveller`, trav.ok, trav.ok ? `${trav.ms}ms` : trav.err);
}

console.log(`\n${passes.length} passed, ${failures.length} failed`);
if (failures.length) {
  console.log("\nFailures:");
  for (const f of failures) console.log(` - ${f.name}: ${f.detail}`);
  process.exit(1);
}
console.log("All production API sweep checks passed.");
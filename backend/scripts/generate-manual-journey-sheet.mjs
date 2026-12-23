#!/usr/bin/env node
/**
 * Single master manual sheet: docs/CRM_V1_MANUAL_MASTER_SHEET.csv
 * (replaces needing to juggle multiple CSV/MD files for a UI test pass)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const documentsOut = join(
  process.env.HOME || "",
  "Documents",
  "Ternigo-CRM-Manual-Tests",
);

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"' && text[i + 1] === '"') {
        cur += '"';
        i += 1;
        continue;
      }
      if (c === '"') {
        inQ = false;
        continue;
      }
      cur += c;
      continue;
    }
    if (c === '"') {
      inQ = true;
      continue;
    }
    if (c === ",") {
      row.push(cur);
      cur = "";
      continue;
    }
    if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cur);
      cur = "";
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      continue;
    }
    cur += c;
  }
  if (cur || row.length) {
    row.push(cur);
    if (row.some((cell) => cell.trim())) rows.push(row);
  }
  return rows;
}

function esc(v) {
  const s = String(v ?? "").replace(/\r?\n/g, " ");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function userJourney(area, phase, type, route) {
  const a = String(area || "").toLowerCase();
  const isApiOnly =
    type === "Automated" ||
    (type === "Manual API" && !String(route).includes("ternigo.in"));
  if (isApiOnly) return "00 — Optional API / CI (skip for pure UI pass)";

  if (a.includes("shell")) return "01 — Login & CRM shell";
  if (a.includes("my day")) return "02 — My Day";
  if (a.includes("leads list") || a.includes("new lead") || a.includes("dedupe"))
    return "03 — Leads list & create";
  if (a.includes("board") || a.includes("disposition")) return "04 — Board & disposition";
  if (
    a.includes("profile") ||
    a.includes("handoff") ||
    a.includes("scoring") ||
    a.includes("lqe access")
  )
    return "05 — Lead profile & qualification";
  if (a.includes("tasks")) return "06 — Tasks";
  if (a.includes("lqe") || a.includes("qualification")) return "07 — LQE qualification";
  if (a.includes("bridge") || a.includes("requests") || a === "deals" || a.includes("deal"))
    return "08 — Deals / requests pipeline";
  if (a.includes("quote") || a.includes("proposal") || a.includes("public quote"))
    return "09 — Quotes & send to traveller";
  if (a.includes("booking") || a.includes("payment") || a.includes("bank"))
    return "10 — Bookings & payments";
  if (
    a.includes("journey") ||
    a.includes("gate") ||
    a.includes("change") ||
    a.includes("post-trip") ||
    a.includes("co-traveller")
  )
    return "11 — Journey hub (agent)";
  if (a.includes("departure") || a.includes("trip issue") || a.includes("at-risk"))
    return "12 — Departures & trip issues";
  if (a.includes("partner") || a.includes("roster")) return "13 — Travel partners";
  if (
    a.includes("automation") ||
    a.includes("template") ||
    a.includes("integration") ||
    a.includes("sla")
  )
    return "14 — Automations & integrations";
  if (
    a.includes("dashboard") ||
    a.includes("report") ||
    a.includes("gamification") ||
    a.includes("incentive") ||
    a.includes("payroll")
  )
    return "15 — Dashboards & incentives";
  if (a.includes("approval") || a.includes("team") || a.includes("leave"))
    return "16 — Team lead & approvals";
  if (
    a.includes("portal") ||
    a.includes("customer") ||
    String(route).includes("/trips/") ||
    String(route).includes("/q/")
  )
    return "17 — Traveller portal (customer login)";
  if (a.includes("settings") || a.includes("pipeline") || a.includes("users") || a.includes("hours"))
    return "18 — Admin CRM settings";
  if (a.includes("availability")) return "19 — Agent availability & capacity";
  if (a.includes("auto-assign")) return "20 — Auto-assign";
  if (a.includes("environment") || a.includes("auth") || a.includes("security"))
    return "00 — Optional API / CI (skip for pure UI pass)";
  return `21 — Other: ${area}`;
}

function loginAs(persona) {
  const p = String(persona || "").toLowerCase();
  if (p.includes("travel expert") || p === "te")
    return "https://www.ternigo.in/admin/login — Travel Expert (e.g. e2e_crm_te)";
  if (p.includes("lqe")) return "https://www.ternigo.in/admin/login — LQE (e.g. e2e_crm_lqe)";
  if (p.includes("team lead") || p.includes("tl"))
    return "https://www.ternigo.in/admin/login — Team lead (e.g. e2e_crm_tl)";
  if (p.includes("admin")) return "https://www.ternigo.in/admin/login — CRM admin / super-admin";
  if (p.includes("customer") || p.includes("traveller") || p.includes("portal"))
    return "https://www.ternigo.in/login — traveller account (match deal email)";
  if (p.includes("anyone") || p.includes("ci")) return "N/A (API or public)";
  return "https://www.ternigo.in/admin/login — use persona column";
}

function startUrl(route) {
  const r = String(route || "").trim();
  if (!r) return "";
  if (r.startsWith("http")) return r.split("→")[0].trim();
  if (r.startsWith("/")) return `https://www.ternigo.in${r.split(/\s/)[0]}`;
  if (r.startsWith("GET ") || r.startsWith("POST "))
    return "(API — see route_or_endpoint column)";
  if (r.includes("ternigo.in")) return r;
  return `https://www.ternigo.in/admin/crm — context: ${r.slice(0, 100)}`;
}

function manualFocus(type, journey, priority) {
  if (journey.startsWith("00")) return "SKIP unless validating API";
  if (String(type).includes("Manual") && (priority === "P0" || priority === "P1")) return "FOLLOW — core UI";
  if (String(type).includes("Manual")) return "FOLLOW — when time permits";
  return "Reference only (automated)";
}

const src = readFileSync(join(root, "docs/CRM_V1_PROD_TEST_CASES.csv"), "utf8");
const table = parseCsv(src);
const header = table[0];
const col = (name) => header.indexOf(name);
const rows = table
  .slice(1)
  .filter((r) => r[col("test_id")]?.startsWith("TC-"))
  .map((r) => ({
    test_id: r[col("test_id")],
    phase: r[col("phase")],
    area: r[col("area")],
    persona: r[col("persona")],
    type: r[col("type")],
    priority: r[col("priority")],
    route: r[col("route_or_endpoint")],
    preconditions: r[col("preconditions")],
    steps: r[col("test_steps")],
    expected: r[col("expected_result")],
    detail_ref: r[col("automated_ref")],
    last_auto_result: r[col("pass_fail")] || "",
    last_auto_notes: r[col("notes")] || "",
  }));

rows.sort((a, b) => {
  const ja = userJourney(a.area, a.phase, a.type, a.route);
  const jb = userJourney(b.area, b.phase, b.type, b.route);
  if (ja !== jb) return ja.localeCompare(jb);
  return a.test_id.localeCompare(b.test_id);
});

let journeyStep = 0;
let prevJourney = "";
const outHeader = [
  "manual_focus",
  "user_journey",
  "step_in_journey",
  "test_id",
  "phase",
  "area",
  "persona",
  "priority",
  "test_type",
  "login_url_and_account",
  "start_here",
  "route_or_endpoint",
  "preconditions",
  "what_you_do",
  "you_should_see",
  "detail_reference",
  "last_automation_result",
  "last_automation_notes",
  "manual_result",
  "tester",
  "date_tested",
  "your_notes",
];

const outLines = [outHeader.map(esc).join(",")];
for (const r of rows) {
  const journey = userJourney(r.area, r.phase, r.type, r.route);
  if (journey !== prevJourney) {
    prevJourney = journey;
    journeyStep = 0;
  }
  journeyStep += 1;
  const focus = manualFocus(r.type, journey, r.priority);
  outLines.push(
    [
      focus,
      journey,
      journeyStep,
      r.test_id,
      r.phase,
      r.area,
      r.persona,
      r.priority,
      r.type,
      loginAs(r.persona),
      startUrl(r.route),
      r.route,
      r.preconditions,
      r.steps,
      r.expected,
      r.detail_ref,
      r.last_auto_result,
      r.last_auto_notes,
      "",
      "",
      "",
      "",
    ]
      .map(esc)
      .join(","),
  );
}

const masterPath = join(root, "docs/CRM_V1_MANUAL_MASTER_SHEET.csv");
writeFileSync(masterPath, `${outLines.join("\n")}\n`);

const readme = `# Follow this for manual CRM testing

**Use only this file:** \`CRM_V1_MANUAL_MASTER_SHEET.csv\`

Open in Excel or Google Sheets. Work top to bottom:

1. Filter \`manual_focus\` = \`FOLLOW — core UI\` for a minimum release pass (add P1 rows next).
2. Skip rows where \`user_journey\` starts with \`00 — Optional API\` unless you care about API checks.
3. For each row: log in as \`login_url_and_account\` → open \`start_here\` → do \`what_you_do\` → confirm \`you_should_see\`.
4. Fill \`manual_result\` (Pass / Fail / Skip), \`tester\`, \`date_tested\`, \`your_notes\`.

**Prod:** https://www.ternigo.in · E2E users: e2e_crm_te / e2e_crm_lqe / e2e_crm_tl (password E2eCrmTest!26) or your admin user.

Longer narrative: repo \`docs/CRM_V1_MANUAL_TESTING.md\` (optional read alongside this sheet).

Regenerate:
\`cd ~/Documents/terningo/backend && node scripts/generate-manual-journey-sheet.mjs\`
`;

const readmePath = join(root, "docs/CRM_V1_MANUAL_MASTER_README.md");
writeFileSync(readmePath, readme);

try {
  const { mkdirSync, copyFileSync } = await import("node:fs");
  mkdirSync(documentsOut, { recursive: true });
  copyFileSync(masterPath, join(documentsOut, "CRM_V1_MANUAL_MASTER_SHEET.csv"));
  copyFileSync(readmePath, join(documentsOut, "README_FOLLOW_THIS.md"));
  console.log(`Copied → ${documentsOut}/`);
} catch (e) {
  console.warn("Documents copy skipped:", e.message);
}

console.log(`Master sheet: ${rows.length} rows → ${masterPath}`);
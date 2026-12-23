/**
 * Sync repo_status in docs/CRM_V1_SCREEN_MATRIX.csv from shipped routes (Dec 2026).
 * Usage: node backend/scripts/sync-crm-screen-matrix.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const csvPath = join(root, "docs/CRM_V1_SCREEN_MATRIX.csv");

function parseCsvLine(line) {
  const result = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQuotes && line[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === "," && !inQuotes) {
      result.push(field);
      field = "";
    } else {
      field += c;
    }
  }
  result.push(field);
  return result;
}

function escapeCsvField(value) {
  const s = String(value ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function formatCsvLine(cols) {
  return cols.map(escapeCsvField).join(",");
}

/** screen_id → repo_status */
const STATUS = {
  "01": "migrated_pass1",
  "02": "migrated_pass3",
  "03": "migrated_pass1",
  "04": "migrated_pass1",
  "05": "migrated_pass1",
  "06": "migrated_pass1",
  "07": "migrated_pass1",
  "08": "migrated_pass1",
  "09": "migrated_pass2",
  "10": "migrated_pass3",
  "11": "migrated_pass3",
  R1: "migrated_pass3",
  R2: "migrated_pass3",
  R3: "migrated_pass3",
  R4: "migrated_pass3",
  R5: "migrated_pass2",
  A1: "migrated_pass1",
  A2: "migrated_pass2",
  A3: "migrated_pass1",
  A4: "migrated_pass1",
  A5: "migrated_pass2",
  Q0: "design_only",
  Q1: "migrated_pass2",
  Q2: "migrated_pass1",
  Q3: "migrated_pass2",
  Q4: "migrated_pass1",
  Q5: "migrated_pass1",
  Q6: "migrated_pass1",
  L0: "design_only",
  L1: "migrated_pass4",
  L2: "migrated_pass1",
  L3: "migrated_pass1",
  L4: "migrated_pass1",
  L5: "migrated_pass2",
  L5b: "migrated_pass2",
  L6: "migrated_pass3",
  L7: "migrated_pass2",
  L8: "migrated_pass2",
  AU1: "migrated_pass2",
  AU2: "migrated_pass2",
  AU3: "migrated_pass1",
  AU4: "migrated_pass1",
  AU5: "migrated_pass1",
  AU6: "migrated_pass2",
  AU7: "migrated_pass1",
  AU8: "migrated_pass2",
  AU9: "migrated_pass2",
  AU10: "migrated_pass2",
  FM0: "migrated_pass2",
  FM1: "migrated_pass1",
  FM2: "partial",
  FM3: "migrated_pass3",
  FM4: "migrated_pass2",
  FM5: "migrated_pass1",
  FM6: "migrated_pass2",
  FM7: "design_only",
  FM8: "migrated_pass2",
  G1: "migrated_pass2",
  G2: "migrated_pass2",
  G3: "design_only",
  G4: "migrated_pass2",
  G5: "migrated_pass2",
  G6: "migrated_pass2",
  G7: "migrated_pass2",
};

const ROUTE_FIX = {
  "01": "/admin/crm/my-day",
  "02": "/admin/crm/reports",
  "03": "/admin/crm/leads/board",
  "04": "/admin/crm/leads",
  "05": "/admin/crm/leads/new",
  "07": "/admin/crm/leads/[travellerId]",
  "08": "/admin/crm/tasks",
  "09": "/admin/crm/quotes/[dealId]/build",
  "10": "/admin/crm/bookings",
  "11": "/admin/crm/partners",
  R1: "/admin/crm/dashboard",
  R2: "/admin/crm/dashboard",
  R3: "/admin/crm/dashboard",
  R4: "/admin/crm/dashboard",
  L1: "/admin/crm/journeys/[id]",
  L6: "/admin/crm/departures",
  L7: "/admin/crm/journeys/[id]/post-trip",
  L8: "/admin/crm/journeys/[id]/changes",
  Q6: "/admin/crm/approvals",
  G1: "/admin/crm/me/performance",
  G4: "/admin/crm/settings/gamification",
  G6: "/admin/crm/settings/incentives",
  G7: "/admin/crm/settings/incentives/[planId]",
  L5: "/trips/portal/[dealId]",
  A1: "/admin/crm/settings/users",
  A2: "/admin/crm/settings/scoring",
  A3: "/admin/crm/settings/assignment",
  A4: "/admin/crm/settings/sla",
  A5: "/admin/crm/settings/pipeline",
  Q2: "/admin/crm/quotes/[dealId]/send",
  Q4: "/admin/crm/quotes/[dealId]/revise",
  Q5: "/admin/crm/quotes/[dealId]/compare",
  R5: "/admin/crm/leads/[travellerId]",
};

const raw = readFileSync(csvPath, "utf8");
const lines = raw.trimEnd().split("\n");
const out = [lines[0]];

for (let i = 1; i < lines.length; i++) {
  const cols = parseCsvLine(lines[i]);
  if (cols.length < 7) {
    out.push(lines[i]);
    continue;
  }
  const screenId = cols[0].trim();
  const statusKey = screenId === "L5b" ? "L5b" : screenId.replace(/\s+.*/, "");
  if (STATUS[statusKey]) cols[6] = STATUS[statusKey];
  if (ROUTE_FIX[statusKey]) cols[5] = ROUTE_FIX[statusKey];
  out.push(formatCsvLine(cols));
}

writeFileSync(csvPath, `${out.join("\n")}\n`);
console.log(`Updated ${out.length - 1} screen rows in ${csvPath}`);
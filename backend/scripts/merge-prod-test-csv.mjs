#!/usr/bin/env node
/**
 * Merge API + UI test run JSON into CRM_V1_PROD_TEST_CASES.csv
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const csvPath = join(root, "docs", "CRM_V1_PROD_TEST_CASES.csv");

function parseCsv(text) {
  const rows = [];
  const lines = text.split(/\r?\n/).filter((l) => l.length);
  const header = lines[0].split(",");
  for (let i = 1; i < lines.length; i += 1) {
    const cols = [];
    let cur = "";
    let inQ = false;
    for (const ch of lines[i]) {
      if (ch === '"') {
        inQ = !inQ;
        continue;
      }
      if (ch === "," && !inQ) {
        cols.push(cur);
        cur = "";
        continue;
      }
      cur += ch;
    }
    cols.push(cur);
    const row = {};
    header.forEach((h, j) => {
      row[h] = cols[j] ?? "";
    });
    rows.push(row);
  }
  return { header, rows };
}

function escapeCsv(v) {
  const s = String(v ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

const apiPath = join(root, "docs", "CRM_V1_PROD_TEST_RUN_API.json");
const uiPath = join(root, "docs", "CRM_V1_PROD_TEST_RUN_UI.json");
const remainingPath = join(root, "docs", "CRM_V1_PROD_TEST_RUN_REMAINING.json");

const merged = {};
for (const p of [apiPath, uiPath, remainingPath]) {
  try {
    const data = JSON.parse(readFileSync(p, "utf8"));
    Object.assign(merged, data.results ?? {});
  } catch {
    // missing file
  }
}

const { header, rows } = parseCsv(readFileSync(csvPath, "utf8"));
for (const row of rows) {
  const hit = merged[row.test_id];
  if (hit) {
    row.pass_fail = hit.pass_fail ?? row.pass_fail;
    row.tester = hit.tester ?? row.tester;
    row.notes = hit.notes ?? row.notes;
  }
}

const out = [header.join(",")];
for (const row of rows) {
  out.push(header.map((h) => escapeCsv(row[h])).join(","));
}
writeFileSync(csvPath, `${out.join("\n")}\n`);
console.log(`Updated ${csvPath} (${Object.keys(merged).length} result overrides)`);
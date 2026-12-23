#!/usr/bin/env node
import dotenv from "dotenv";
import puppeteer from "puppeteer";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const backendRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: join(backendRoot, ".env") });

const WEB = "https://www.ternigo.in";
const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SPECS = [
  { username: "e2e_crm_te", crmRole: "travel_expert", label: "Travel expert" },
  { username: "e2e_crm_lqe", crmRole: "lqe", label: "Lead qualification (LQE)" },
  { username: "e2e_crm_tl", crmRole: "team_lead", label: "Team lead" },
];

const adminUser = process.env.ADMIN_USERNAME?.trim();
const adminPass = process.env.ADMIN_PASSWORD?.trim();
if (!adminUser || !adminPass) {
  console.error("Set ADMIN_USERNAME and ADMIN_PASSWORD");
  process.exit(1);
}

async function clickButton(page, text, timeout = 8000) {
  return page.evaluate(
    async (text, timeout) => {
      const dl = Date.now() + timeout;
      while (Date.now() < dl) {
        const btn = [...document.querySelectorAll("button")].find(
          (b) => b.textContent?.trim() === text,
        );
        if (btn) {
          btn.click();
          return true;
        }
        await new Promise((r) => setTimeout(r, 200));
      }
      return false;
    },
    text,
    timeout,
  );
}

const browser = await puppeteer.launch({
  headless: true,
  executablePath: chrome,
  args: ["--no-sandbox"],
});
const page = await browser.newPage();
await page.goto(`${WEB}/admin/login`, { waitUntil: "networkidle2", timeout: 90_000 });
await page.type('input[autocomplete="username"]', adminUser, { delay: 12 });
await page.type('input[type="password"]', adminPass, { delay: 12 });
await page.click('button[type="submit"]');
await page.waitForFunction(() => !window.location.pathname.includes("/admin/login"), {
  timeout: 120_000,
});

await page.goto(`${WEB}/admin/users`, { waitUntil: "networkidle2", timeout: 90_000 });
await sleep(2000);

for (const spec of SPECS) {
  const opened = await page.evaluate((uname) => {
    const row = [...document.querySelectorAll("li")].find(
      (li) => li.innerText.includes("@" + uname) || li.innerText.includes(uname),
    );
    if (!row) return false;
    const btn = [...row.querySelectorAll("button")].find((b) =>
      (b.textContent || "").includes("Edit access"),
    );
    btn?.click();
    return Boolean(btn);
  }, spec.username);
  if (!opened) {
    console.warn(`${spec.username}: row not found`);
    continue;
  }
  await sleep(800);
  await page.evaluate((crmRole) => {
    const sel = [...document.querySelectorAll("select")].find((s) =>
      [...s.options].some((o) => o.value === crmRole),
    );
    if (sel) {
      sel.value = crmRole;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }, spec.crmRole);
  const saved = await clickButton(page, "Save access");
  await sleep(2000);
  console.log(`${spec.username} → ${spec.crmRole}: ${saved ? "saved" : "save button missing"}`);
  await clickButton(page, "Close editor", 3000);
}

await browser.close();
console.log("done");
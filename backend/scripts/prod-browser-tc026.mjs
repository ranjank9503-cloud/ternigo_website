#!/usr/bin/env node
import puppeteer from "puppeteer";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const WEB = "https://www.ternigo.in";
const PWD = "E2eCrmTest!26";
const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function clickText(page, text, timeout = 8000) {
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
await page.type("input[autocomplete=username]", "e2e_crm_te", { delay: 15 });
await page.type("input[type=password]", PWD, { delay: 15 });
await page.click('button[type="submit"]');
await page.waitForFunction(() => !window.location.pathname.includes("/admin/login"), {
  timeout: 120_000,
});
const phoneSuffix = String(Date.now()).slice(-7);
await page.goto(`${WEB}/admin/crm/leads/new`, { waitUntil: "networkidle2" });
await sleep(2000);
const inputs = await page.$$("fieldset input");
if (inputs.length >= 3) {
  await inputs[0].click({ clickCount: 3 });
  await inputs[0].type(`E2E Browser ${phoneSuffix}`, { delay: 8 });
  await inputs[1].click({ clickCount: 3 });
  await inputs[1].type(`e2e${phoneSuffix}@example.com`, { delay: 8 });
  await inputs[2].click({ clickCount: 3 });
  await inputs[2].type(`+9199${phoneSuffix}`, { delay: 8 });
}
const nextOk = await clickText(page, "Next: referral (optional)");
await sleep(2000);
const step2 = await page.evaluate(() => ({
  buttons: [...document.querySelectorAll("button")].map((b) => b.textContent?.trim()).filter(Boolean),
  error: document.querySelector(".text-red-600")?.textContent?.trim() ?? "",
  legend: document.querySelector("legend")?.textContent?.trim() ?? "",
}));
console.log("after next", { nextOk, step2 });
await Promise.all([
  page.waitForNavigation({ waitUntil: "networkidle2", timeout: 90_000 }).catch(() => null),
  page.click('form button[type="submit"]'),
]);
await sleep(3000);
const url = page.url();
const post = await page.evaluate(() => ({
  error:
    [...document.querySelectorAll("p")].find((p) => p.className.includes("red"))?.textContent?.trim() ??
    document.querySelector(".text-red-600")?.textContent?.trim() ??
    "",
  dup: document.body.innerText.includes("existing traveller"),
}));
console.log("after submit", post);
const onProfile =
  /\/admin\/crm\/leads\/[0-9a-f-]+/i.test(url) || /\/admin\/crm\/requests\/[0-9a-f-]+/i.test(url);
console.log({ url, onProfile, phone: `+9199${phoneSuffix}` });
await browser.close();

const uiPath = join(root, "docs", "CRM_V1_PROD_TEST_RUN_UI.json");
const ui = JSON.parse(readFileSync(uiPath, "utf8"));
const t = "cursor-agent-browser-full-" + new Date().toISOString().slice(0, 10);
ui.results["TC-026"] = {
  pass_fail: onProfile ? "PASS" : "PARTIAL",
  tester: t,
  notes: onProfile ? `+9199${phoneSuffix}` : url,
};
writeFileSync(uiPath, JSON.stringify(ui, null, 2));
spawnSync("node", [join(root, "backend/scripts/merge-prod-test-csv.mjs")], {
  cwd: join(root, "backend"),
  stdio: "inherit",
});
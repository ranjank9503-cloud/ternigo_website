/**
 * PRD §18 Meera / Kabir style threshold+rate checks (offline math, no DB).
 * Run: node backend/scripts/smoke-incentive-math.mjs
 */
import { computeIncentiveFromMargin } from "../src/crm/crmIncentives.js";

const plan = {
  marginThresholdPct: 8,
  ratePct: 5,
  leadSourceRates: { referral: 7 },
};

const cases = [
  { name: "Meera-like (margin ₹50k)", marginInr: 50_000, source: "inbound", expect: 2300 },
  { name: "Kabir-like (margin ₹120k)", marginInr: 120_000, source: "inbound", expect: 5520 },
  { name: "Referral rate", marginInr: 100_000, source: "referral", expect: 6440 },
  { name: "Small margin (8% threshold strip)", marginInr: 10_000, source: "inbound", expect: 460 },
];

let failed = 0;
for (const c of cases) {
  const { amountInr } = computeIncentiveFromMargin(c.marginInr, plan, { leadSource: c.source });
  const ok = amountInr === c.expect;
  console.log(`${ok ? "✓" : "✗"} ${c.name}: ₹${amountInr} (expected ₹${c.expect})`);
  if (!ok) failed += 1;
}

if (failed) {
  console.error(`\n${failed} case(s) failed.`);
  process.exit(1);
}
console.log("\nAll incentive math smoke cases passed.");
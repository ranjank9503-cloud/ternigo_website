import { runIncentiveAcceptanceFixtures } from "../src/crm/crmIncentiveAcceptanceFixtures.js";
import { computeIncentiveFromMargin } from "../src/crm/crmIncentives.js";

const result = runIncentiveAcceptanceFixtures();
console.log("Meera:", result.meera.pass ? "pass" : "FAIL", result.meera);
console.log("Kabir:", result.kabir.pass ? "pass" : "FAIL", result.kabir);

const plan = { marginThresholdPct: 8, ratePct: 5, leadSourceRates: { referral: 7 } };
const { amountInr } = computeIncentiveFromMargin(50_000, plan, { leadSource: "inbound" });
if (amountInr !== 2300) {
  console.error("threshold engine regression failed", amountInr);
  process.exit(1);
}

if (!result.allPass) {
  console.error("\nAcceptance fixtures failed.");
  process.exit(1);
}
console.log("\nAll incentive acceptance fixtures passed.");
/**
 * Quick regression smoke for CRM v1 Phase 0/1 (no DB required for most checks).
 * Usage: node backend/scripts/smoke-crm-v1-regression.mjs
 */
import {
  extraCapabilityForCrmRequest,
  isLqeBlockedCrmPath,
} from "../src/crm/crmRouteAccess.js";
import { crmRoleHasCapability } from "../src/crm/crmPermissions.js";
import {
  fiscalYearStartYear,
  nextQuoteNumber,
  nextJourneyNumber,
  nextReceiptNumber,
} from "../src/crm/crmSequences.js";
import { qualificationProgressForTraveller } from "../src/crm/crmLeadQualification.js";
import { DEFAULT_CRM_PIPELINE, stageForStatus } from "../src/crm/crmPipelineConfig.js";
import { CRM_AUTOMATION_CATALOGUE } from "../src/crm/crmAutomationCatalog.js";
import { EXPECTED_CATALOGUE_COUNT } from "../src/crm/crmAutomationCatalog77.js";
import { CRM_AUTOMATION_HANDLER_CODES } from "../src/crm/crmAutomationEngine.js";
import { computeQuoteCommercial, QUOTE_MARGIN_FLOOR_PCT } from "../src/dealProposals.js";
import { marginFromSellCost } from "../src/crm/crmQuoteLineItems.js";
import { ingestFlightStatusWebhook } from "../src/crm/crmFlightStatusWebhook.js";
import { formatPortalOcrHint } from "../src/crm/portalDocumentOcr.js";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// Route access
assert(
  isLqeBlockedCrmPath("/crm/deals/abc", "GET"),
  "LQE blocked on deals GET",
);
assert(
  !isLqeBlockedCrmPath("/crm/v1/travellers", "GET"),
  "LQE allowed travellers",
);
assert(
  extraCapabilityForCrmRequest("GET", "/crm/v1/travellers", { scope: "team" }) ===
    "manage_team_travellers",
  "team scope needs manage_team",
);
assert(
  extraCapabilityForCrmRequest("PATCH", "/crm/v1/pipeline", {}) === "__pipeline_admin__",
  "pipeline patch admin token",
);
assert(
  crmRoleHasCapability("travel_expert", "manage_deals"),
  "TE can manage deals",
);
assert(
  !crmRoleHasCapability("lqe", "manage_deals"),
  "LQE cannot manage deals",
);

// Sequences (no DB)
const j = await nextJourneyNumber(new Date("2026-06-01T00:00:00Z"));
assert(j.startsWith("J-2026-"), `journey prefix ${j}`);
const q = await nextQuoteNumber(new Date("2026-06-01T00:00:00Z"));
assert(q.startsWith("Q-2026-"), `quote prefix ${q}`);
assert(fiscalYearStartYear(new Date("2026-03-01T00:00:00Z")) === 2025, "FY boundary Mar");
assert(fiscalYearStartYear(new Date("2026-04-01T00:00:00Z")) === 2026, "FY boundary Apr");
const rc = await nextReceiptNumber(new Date("2026-12-01T00:00:00Z"));
assert(/^RC-\d{4}$/.test(rc.receiptNumber), `receipt format ${rc.receiptNumber}`);

// Qualification 6/6
const partial = qualificationProgressForTraveller({
  destinationLabel: "Bali",
  budgetBand: "",
  departureDate: null,
  travelersCount: null,
  leadSource: "",
  decisionMaker: "",
  score: 40,
});
assert(partial.complete === 1 && partial.total === 6, "qualification partial count");
const full = qualificationProgressForTraveller({
  destinationLabel: "Bali",
  budgetBand: "50k-85k",
  departureDate: "2026-08-01",
  travelersCount: 2,
  leadSource: "web",
  decisionMaker: "Self",
  score: 55,
});
assert(full.readyToHandoff, "qualification ready at 55");

// Pipeline config
assert(DEFAULT_CRM_PIPELINE.stages.length >= 3, "pipeline stages");
assert(stageForStatus(DEFAULT_CRM_PIPELINE, "Discovery") === "QUALIFIED", "stage map");

assert(
  CRM_AUTOMATION_CATALOGUE.length === EXPECTED_CATALOGUE_COUNT,
  `automation catalogue ${CRM_AUTOMATION_CATALOGUE.length}`,
);

const DEPTH_SLICE_CODES = [
  "D1",
  "D6",
  "D8",
  "D9",
  "D10",
  "E2",
  "E4",
  "E5",
  "E7",
  "E8",
  "E9",
  "E10",
];
for (const code of DEPTH_SLICE_CODES) {
  assert(CRM_AUTOMATION_HANDLER_CODES.includes(code), `automation handler ${code}`);
}
const liveScheduled = CRM_AUTOMATION_CATALOGUE.filter(
  (e) =>
    e.implementation === "live" &&
    (e.scheduleKind === "every_tick" || e.scheduleKind === "daily_window"),
).length;
assert(liveScheduled >= 40, `live scheduled automations ${liveScheduled}`);

const commercial = computeQuoteCommercial({
  amountPaise: 100_000_00,
  costPaise: 95_000_00,
  discountPercent: 5,
});
assert(commercial.needsApproval, "low margin triggers Q6");
assert(
  marginFromSellCost(100_000, 95_000) < QUOTE_MARGIN_FLOOR_PCT,
  "line margin floor math",
);

const badFlight = await ingestFlightStatusWebhook({});
assert(badFlight.status === 400, "flight webhook requires deal id");

const hint = formatPortalOcrHint(
  { fullName: "Aarav Mehta", expiryDate: "2030-01-01", passportNumberLast4: "1234" },
  "passport",
);
assert(hint.includes("Aarav"), `ocr hint ${hint}`);

console.log("crm v1 regression smoke: all checks passed");
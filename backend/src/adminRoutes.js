import { Router } from "express";
import {
  finalizeBookingShare,
  getBookingById,
  listBookings,
  updateBookingForAdmin,
  updateBookingStatus,
} from "./bookings.js";
import { getRawCatalog, saveCatalog } from "./catalog.js";
import {
  deleteItinerarySlug,
  getItineraryTemplates,
  saveItineraryForSlug,
} from "./destinations.js";
import { importItineraryFromPdfFile } from "./itineraryPdfImport.js";
import {
  getRawDestinationProfiles,
  saveDestinationProfiles,
} from "./destinationProfiles.js";
import { getRawPropertyProfiles, savePropertyProfiles } from "./propertyProfiles.js";
import { listJourneyInquiries } from "./journeyInquiries.js";
import { listAtRiskDeals } from "./dealSla.js";
import { listCrmAgentsForAdmin } from "./crmAgents.js";
import {
  listCrmAgentSettings,
  patchCrmAgentSettings,
  patchCrmAutoAssignSettings,
} from "./crmAgentSettings.js";
import {
  countOverdueTasks,
  createManualDeal,
  getDealDetail,
  getDealWorkflowMeta,
  getLeadAttributionSummary,
  listDealTasks,
  listDeals,
  logDealCommunication,
  patchDeal,
  transitionDeal,
} from "./deals.js";
import { applyTravellerDisposition } from "./crm/crmDispositions.js";
import { prepareAdminDealTransition } from "./crm/crmTransitionGuard.js";
import { buildMyDayPayload } from "./crm/crmMyDay.js";
import { buildReportsDashboard, getReportsSnapshot } from "./crm/crmReports.js";
import {
  getGamificationRules,
  getMeGamification,
  getXpLeaderboard,
  setGamificationRules,
} from "./crm/crmGamification.js";
import {
  approveIncentivePlan,
  exportPayrollCsv,
  getIncentiveAdminSummary,
  getIncentivePlan,
  getMyIncentiveSummary,
  listIncentivePlans,
  proposeIncentivePlanLive,
  upsertIncentivePlan,
} from "./crm/crmIncentives.js";
import { listPartnerDirectory } from "./crm/crmJourneyPartners.js";
import {
  assertCrmAccess,
  assertCrmCapability,
  getCrmProfileForAdminUser,
} from "./crm/crmPermissions.js";
import { crmRouteAccessMiddleware } from "./crm/crmRouteAccess.js";
import { syncTravellersFromDeals } from "./crm/crmSyncFromDeals.js";
import {
  cancelCrmTask,
  completeCrmTaskWithDisposition,
  createCrmTask,
  getCrmTaskById,
  listCrmTasks,
  listCrmTasksForTraveller,
  resolveTaskOwnerIds,
} from "./crm/crmTasks.js";
import { getCrmMeAgent, patchCrmMeAgent } from "./crm/crmMeAgent.js";
import { getCrmPipelineConfig, setCrmPipelineConfig } from "./crm/crmPipelineConfig.js";
import {
  getLeadScoreWeights,
  setLeadScoreWeights,
} from "./crm/crmLeadScoreConfig.js";
import {
  acceptTravellerHandoff,
  initiateTravellerHandoff,
  rejectTravellerHandoff,
  suggestHandoffTargets,
} from "./crm/crmHandoffs.js";
import { rescoreAllTravellers, rescoreTravellerById } from "./crm/crmTravellerScore.js";
import {
  listAutomationDefinitions,
  listAutomationRuns,
  patchAutomationDefinition,
} from "./crm/crmAutomationEngine.js";
import {
  listMessageTemplates,
  patchMessageTemplate,
} from "./crm/crmMessageTemplates.js";
import {
  deleteAutomationPause,
  listAutomationPauses,
  upsertAutomationPause,
} from "./crm/crmAutomationPauses.js";
import { getCrmIntegrationsStatus } from "./crm/crmIntegrationsStatus.js";
import { listActivitiesForTraveller } from "./crm/crmActivities.js";
import { listCrmTeams } from "./crm/crmTeams.js";
import {
  createJourney,
  getJourneyById,
  getJourneyByLegacyDealId,
  listJourneysForTraveller,
} from "./crm/journeys.js";
import {
  createTraveller,
  findTravellerDuplicates,
  getTravellerById,
  getTravellerByLegacyDealId,
  enrichTravellerListItem,
  enrichTravellerListItems,
  listTravellers,
  mergeTravellersIntoPrimary,
  patchTraveller,
} from "./crm/travellers.js";
import {
  getItineraryLibrary,
  patchItineraryLibrary,
  saveItineraryLibrary,
} from "./itineraryLibrary.js";
import { getAdminMe, hasAdminPermission, loginAdmin, requireAdmin } from "./adminAuth.js";
import { ADMIN_PERMISSION_KEYS, ADMIN_ROLE_PRESETS } from "./adminPermissions.js";
import { createAdminUser, listAdminUsers, updateAdminUser } from "./adminUsers.js";
import {
  creditTravelerWallet,
  getTravelerWalletSummary,
  searchTravelersForWallet,
} from "./travelerWallet.js";
import { uploadImageMemory, uploadPdfMemory, uploadSpreadsheetMemory } from "./upload.js";
import { isS3Configured, uploadMediaObject } from "./s3Storage.js";
import { resolveMediaUrl } from "./mediaUrls.js";
import { sendItineraryPdfResponse } from "./itineraryPdf.js";
import { getFaqDocument, saveFaq } from "./faq.js";
import { getPageSeoAdmin, savePageSeo } from "./pageSeo.js";

const router = Router();

function requestChangesAdminAccess(body) {
  const payload = body ?? {};
  return (
    payload.permissions !== undefined ||
    payload.isSuperAdmin !== undefined ||
    payload.rolePreset !== undefined
  );
}

function sanitizeSegment(raw) {
  return String(raw ?? "uploads")
    .trim()
    .replace(/[^a-z0-9/-]/gi, "-")
    .replace(/\/+/g, "/")
    .slice(0, 80);
}

router.post("/login", async (req, res) => {
  try {
    const result = await loginAdmin(req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ token: result.token, admin: result.admin, ok: true });
  } catch (err) {
    console.error("admin login error", err);
    res.status(500).json({ error: "Sign in failed." });
  }
});

router.use(requireAdmin);

router.use("/crm", crmRouteAccessMiddleware);

router.get("/me", async (req, res) => {
  const admin = await getAdminMe(req);
  if (!admin) {
    res.status(401).json({ error: "Unauthorized." });
    return;
  }
  res.json({ admin });
});

router.get("/users/meta", (_req, res) => {
  res.json({
    permissions: ADMIN_PERMISSION_KEYS,
    rolePresets: Object.entries(ADMIN_ROLE_PRESETS).map(([key, value]) => ({
      key,
      label: value.label,
      isSuperAdmin: value.isSuperAdmin,
      permissions: value.permissions,
    })),
  });
});

router.get("/traveler-wallets/search", async (req, res) => {
  try {
    if (!req.adminUser?.isSuperAdmin) {
      res.status(403).json({ error: "Only a super admin can manage traveler wallets." });
      return;
    }
    const result = await searchTravelersForWallet(req.query.q ?? req.query.query ?? "");
    res.json({ travelers: result.travelers });
  } catch (err) {
    console.error("traveler wallet search error", err);
    res.status(500).json({ error: "Could not search travelers." });
  }
});

router.get("/traveler-wallets/:userId", async (req, res) => {
  try {
    if (!req.adminUser?.isSuperAdmin) {
      res.status(403).json({ error: "Only a super admin can manage traveler wallets." });
      return;
    }
    const result = await getTravelerWalletSummary(req.params.userId);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({
      balanceInr: result.balanceInr,
      balancePaise: result.balancePaise,
      ledger: result.ledger,
    });
  } catch (err) {
    console.error("traveler wallet fetch error", err);
    res.status(500).json({ error: "Could not load wallet." });
  }
});

router.post("/traveler-wallets/credit", async (req, res) => {
  try {
    if (!req.adminUser?.isSuperAdmin) {
      res.status(403).json({ error: "Only a super admin can credit traveler wallets." });
      return;
    }
    const userId = String(req.body?.userId ?? "").trim();
    const amountInr = req.body?.amountInr ?? req.body?.amount;
    const note = req.body?.note ?? "";
    const result = await creditTravelerWallet({
      userId,
      amountInr,
      note,
      adminId: req.adminUser.id,
    });
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({
      balanceInr: result.balanceInr,
      balancePaise: result.balancePaise,
      ledgerEntry: result.ledgerEntry,
    });
  } catch (err) {
    console.error("traveler wallet credit error", err);
    res.status(500).json({ error: "Could not credit wallet." });
  }
});

router.get("/users", async (req, res) => {
  try {
    if (!hasAdminPermission(req.adminUser, "users")) {
      res.status(403).json({ error: "You do not have access to manage users." });
      return;
    }
    const users = await listAdminUsers();
    res.json({ users });
  } catch (err) {
    console.error("admin users list error", err);
    res.status(500).json({ error: "Could not load admin users." });
  }
});

router.post("/users", async (req, res) => {
  try {
    if (!hasAdminPermission(req.adminUser, "users")) {
      res.status(403).json({ error: "You do not have access to manage users." });
      return;
    }
    if (requestChangesAdminAccess(req.body) && !req.adminUser.isSuperAdmin) {
      res.status(403).json({ error: "Only a super admin can set roles and permissions." });
      return;
    }
    const result = await createAdminUser(req.body ?? {}, req.adminUser);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(result.status).json({
      user: result.user,
      invite: result.invite ?? null,
    });
  } catch (err) {
    console.error("admin user create error", err);
    res.status(500).json({ error: "Could not create admin user." });
  }
});

router.patch("/users/:id", async (req, res) => {
  try {
    if (!hasAdminPermission(req.adminUser, "users")) {
      res.status(403).json({ error: "You do not have access to manage users." });
      return;
    }
    if (requestChangesAdminAccess(req.body) && !req.adminUser.isSuperAdmin) {
      res.status(403).json({ error: "Only a super admin can change roles and permissions." });
      return;
    }
    const result = await updateAdminUser(req.params.id, req.body ?? {}, req.adminUser);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(result.status).json({ user: result.user });
  } catch (err) {
    console.error("admin user update error", err);
    res.status(500).json({ error: "Could not update admin user." });
  }
});

router.get("/summary", async (_req, res) => {
  try {
    const [inquiries, bookings] = await Promise.all([listJourneyInquiries(), listBookings()]);
    const catalog = getRawCatalog();
    const templates = getItineraryTemplates();

    res.json({
      inquiryCount: inquiries.length,
      bookingCount: bookings.length,
      packageCount: catalog.places.length,
      itineraryCount: Object.keys(templates).length,
      pendingBookings: bookings.filter((b) => b.status === "pending").length,
    });
  } catch (err) {
    console.error("admin summary error", err);
    res.status(500).json({ error: "Could not load summary." });
  }
});

router.get("/inquiries", async (_req, res) => {
  try {
    const inquiries = await listJourneyInquiries();
    res.json({ inquiries });
  } catch (err) {
    console.error("admin inquiries error", err);
    res.status(500).json({ error: "Could not load inquiries." });
  }
});

router.get("/crm/v1/my-day", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const scope = String(req.query.scope ?? "me").trim() === "team" ? "team" : "me";
    const payload = await buildMyDayPayload(req.adminUser, { scope });
    if (payload.error) {
      res.status(payload.status ?? 500).json({ error: payload.error });
      return;
    }
    res.json(payload);
  } catch (err) {
    console.error("crm my-day error", err);
    res.status(500).json({ error: "Could not load My Day." });
  }
});

router.post("/crm/v1/sync-travellers", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const result = await syncTravellersFromDeals();
    res.json(result);
  } catch (err) {
    console.error("crm sync travellers error", err);
    res.status(500).json({ error: "Sync failed." });
  }
});

router.get("/crm/v1/reports/dashboard", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const scope = String(req.query.scope ?? "me").trim() === "team" ? "team" : "me";
    const variant = String(req.query.variant ?? "").trim() || undefined;
    const payload = await buildReportsDashboard(req.adminUser, { scope, variant });
    if (payload.error) {
      res.status(payload.status ?? 500).json({ error: payload.error });
      return;
    }
    res.json(payload);
  } catch (err) {
    console.error("crm reports dashboard error", err);
    res.status(500).json({ error: "Could not load reports dashboard." });
  }
});

router.get("/crm/v1/reports/snapshot", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    res.json({ snapshot: await getReportsSnapshot() });
  } catch (err) {
    console.error("crm reports snapshot error", err);
    res.status(500).json({ error: "Could not load snapshot." });
  }
});

router.get("/crm/v1/me/gamification", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const me = await getMeGamification(req.adminUser.username);
    const incentives = await getMyIncentiveSummary(req.adminUser.username);
    const rules = await getGamificationRules();
    res.json({ gamification: me, incentives, rewards: rules.rewards ?? [] });
  } catch (err) {
    console.error("crm me gamification error", err);
    res.status(500).json({ error: "Could not load gamification." });
  }
});

router.post("/crm/v1/me/rewards/redeem", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const rewardId = String(req.body?.rewardId ?? "").trim();
    if (!rewardId) return res.status(400).json({ error: "rewardId required." });
    const { redeemGamificationReward } = await import("./crm/crmGamification.js");
    const result = await redeemGamificationReward(req.adminUser.username, rewardId);
    if (result.error) return res.status(result.status ?? 400).json(result);
    res.json(result);
  } catch (err) {
    console.error("crm reward redeem error", err);
    res.status(500).json({ error: "Could not redeem reward." });
  }
});

router.get("/crm/v1/gamification/leaderboard", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const profile = req.crmProfile;
    let teamUsernames = [];
    if (String(req.query.scope ?? "") === "team" && profile?.teamId) {
      const { teamMemberUsernames } = await import("./crm/crmPermissions.js");
      teamUsernames = await teamMemberUsernames(profile.teamId);
    }
    const rows = await getXpLeaderboard({ teamUsernames, limit: 15 });
    res.json({ leaderboard: rows });
  } catch (err) {
    console.error("crm leaderboard error", err);
    res.status(500).json({ error: "Could not load leaderboard." });
  }
});

router.get("/crm/v1/settings/gamification", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    res.json({ rules: await getGamificationRules() });
  } catch (err) {
    console.error("crm gamification rules get error", err);
    res.status(500).json({ error: "Could not load gamification rules." });
  }
});

router.patch("/crm/v1/settings/gamification", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    res.json(await setGamificationRules(req.body ?? {}, req.adminUser.username));
  } catch (err) {
    console.error("crm gamification rules patch error", err);
    res.status(500).json({ error: "Could not save gamification rules." });
  }
});

router.get("/crm/v1/rewards/redemptions", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const { listRewardRedemptions } = await import("./crm/crmGamification.js");
    const status = String(req.query.status ?? "requested").trim() || "requested";
    const limit = Number(req.query.limit) || 50;
    const redemptions = await listRewardRedemptions({ status, limit });
    res.json({ redemptions });
  } catch (err) {
    console.error("crm reward redemptions list error", err);
    res.status(500).json({ error: "Could not load redemptions." });
  }
});

router.patch("/crm/v1/rewards/redemptions/:id", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const { patchRewardRedemption } = await import("./crm/crmGamification.js");
    const result = await patchRewardRedemption(
      req.params.id,
      req.body ?? {},
      req.adminUser.username,
    );
    if (result.error) return res.status(result.status ?? 400).json(result);
    res.json(result);
  } catch (err) {
    console.error("crm reward redemption patch error", err);
    res.status(500).json({ error: "Could not update redemption." });
  }
});

router.get("/crm/v1/settings/incentives/acceptance", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const { runIncentiveAcceptanceFixtures } = await import(
      "./crm/crmIncentiveAcceptanceFixtures.js"
    );
    res.json(runIncentiveAcceptanceFixtures());
  } catch (err) {
    console.error("crm incentive acceptance error", err);
    res.status(500).json({ error: "Could not run acceptance fixtures." });
  }
});

router.get("/crm/v1/settings/incentive-plans", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const summary = await getIncentiveAdminSummary();
    res.json(summary);
  } catch (err) {
    console.error("crm incentive plans list error", err);
    res.status(500).json({ error: "Could not load incentive plans." });
  }
});

router.get("/crm/v1/settings/incentive-plans/:planId", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const plan = await getIncentivePlan(req.params.planId);
    if (!plan) {
      res.status(404).json({ error: "Plan not found." });
      return;
    }
    res.json({ plan });
  } catch (err) {
    console.error("crm incentive plan get error", err);
    res.status(500).json({ error: "Could not load plan." });
  }
});

router.patch("/crm/v1/settings/incentive-plans/:planId", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const result = await upsertIncentivePlan(req.params.planId, req.body ?? {}, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({
        error: result.error,
        needsApproval: result.needsApproval,
      });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm incentive plan patch error", err);
    res.status(500).json({ error: "Could not save plan." });
  }
});

router.post("/crm/v1/settings/incentive-plans/:planId/propose-live", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const result = await proposeIncentivePlanLive(
      req.params.planId,
      req.body?.config,
      req.adminUser.username,
    );
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  } catch (err) {
    console.error("crm incentive propose live error", err);
    res.status(500).json({ error: "Could not propose plan." });
  }
});

router.post("/crm/v1/settings/incentive-approvals/:approvalId/approve", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const result = await approveIncentivePlan(req.params.approvalId, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm incentive approve error", err);
    res.status(500).json({ error: "Could not approve plan." });
  }
});

router.get("/crm/v1/settings/incentives/payroll-export", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const month = req.query.month ? String(req.query.month) : undefined;
    const csv = await exportPayrollCsv({ month });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="incentive-payroll-${month ?? "current"}.csv"`,
    );
    res.send(csv);
  } catch (err) {
    console.error("crm payroll export error", err);
    res.status(500).json({ error: "Could not export payroll." });
  }
});

router.post("/crm/v1/settings/incentive-plans", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const result = await upsertIncentivePlan(null, req.body ?? {}, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  } catch (err) {
    console.error("crm incentive plan create error", err);
    res.status(500).json({ error: "Could not create plan." });
  }
});

router.get("/crm/v1/partners/directory", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const category = req.query.category ? String(req.query.category) : null;
    const lines = await listPartnerDirectory({ category, limit: 250 });
    res.json({ lines });
  } catch (err) {
    console.error("crm partners directory error", err);
    res.status(500).json({ error: "Could not load partner directory." });
  }
});

router.get("/crm/v1/partners/roster", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { listPartnerRoster } = await import("./crm/crmTravelPartners.js");
    const category = req.query.category ? String(req.query.category) : null;
    const partners = await listPartnerRoster({
      category,
      activeOnly: req.query.all !== "1",
    });
    res.json({ partners });
  } catch (err) {
    console.error("crm partners roster list error", err);
    res.status(500).json({ error: "Could not load partner roster." });
  }
});

router.post("/crm/v1/partners/roster", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "manage_deals", res))) return;
    const { createPartnerRosterEntry } = await import("./crm/crmTravelPartners.js");
    const result = await createPartnerRosterEntry(req.body ?? {}, req.adminUser.username);
    if (result.error) return res.status(result.status ?? 400).json(result);
    res.status(201).json(result);
  } catch (err) {
    console.error("crm partners roster create error", err);
    res.status(500).json({ error: "Could not create partner." });
  }
});

router.patch("/crm/v1/partners/roster/:id", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "manage_deals", res))) return;
    const { patchPartnerRosterEntry } = await import("./crm/crmTravelPartners.js");
    const result = await patchPartnerRosterEntry(
      req.params.id,
      req.body ?? {},
      req.adminUser.username,
    );
    if (result.error) return res.status(result.status ?? 400).json(result);
    res.json(result);
  } catch (err) {
    console.error("crm partners roster patch error", err);
    res.status(500).json({ error: "Could not update partner." });
  }
});

router.get("/crm/v1/teams", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const teams = await listCrmTeams();
    res.json({ teams });
  } catch (err) {
    console.error("crm teams list error", err);
    res.status(500).json({ error: "Could not load teams." });
  }
});

router.get("/crm/v1/leads/import/fields", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { LEAD_IMPORT_FIELDS } = await import("./crm/crmLeadImport.js");
    res.json({ fields: LEAD_IMPORT_FIELDS });
  } catch (err) {
    console.error("crm lead import fields error", err);
    res.status(500).json({ error: "Could not load import fields." });
  }
});

router.post("/crm/v1/leads/import/parse", (req, res) => {
  uploadSpreadsheetMemory.single("file")(req, res, async (uploadErr) => {
    try {
      if (!(await assertCrmAccess(req.adminUser, res))) return;
      if (uploadErr) {
        res.status(400).json({ error: uploadErr.message || "Upload failed." });
        return;
      }
      const { parseLeadSpreadsheetBuffer, fetchGoogleSheetCsv } = await import(
        "./crm/crmLeadImport.js"
      );
      const googleSheetUrl = String(req.body?.googleSheetUrl ?? "").trim();
      let result;
      if (req.file?.buffer) {
        result = parseLeadSpreadsheetBuffer(req.file.buffer, req.file.originalname ?? "");
      } else if (googleSheetUrl) {
        result = await fetchGoogleSheetCsv(googleSheetUrl);
      } else {
        res.status(400).json({ error: "Upload a file or provide googleSheetUrl." });
        return;
      }
      if (result.error) {
        res.status(result.status ?? 400).json({ error: result.error });
        return;
      }
      res.json(result);
    } catch (err) {
      console.error("crm lead import parse error", err);
      res.status(500).json({ error: "Could not parse spreadsheet." });
    }
  });
});

router.post("/crm/v1/leads/import/run", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { runLeadImport } = await import("./crm/crmLeadImport.js");
    const { rows, mapping, defaults, duplicatePolicy } = req.body ?? {};
    const result = await runLeadImport({
      rows,
      mapping,
      defaults,
      duplicatePolicy: duplicatePolicy === "create" ? "create" : "skip",
    });
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm lead import run error", err);
    res.status(500).json({ error: "Import failed." });
  }
});

router.post("/crm/v1/travellers/dedupe-check", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const body = req.body ?? {};
    const duplicates = await findTravellerDuplicates({
      phone: body.phone ?? body.phoneE164,
      email: body.email,
      excludeId: body.excludeId,
    });
    res.json({ duplicates });
  } catch (err) {
    console.error("crm dedupe check error", err);
    res.status(500).json({ error: "Dedupe check failed." });
  }
});

router.post("/crm/v1/travellers", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const body = req.body ?? {};
    if (!body.ownerId) body.ownerId = req.adminUser.username;
    const result = await createTraveller(body, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({
        error: result.error,
        duplicates: result.duplicates,
      });
      return;
    }
    res.status(201).json(result);
  } catch (err) {
    console.error("crm traveller create error", err);
    res.status(500).json({ error: "Could not create traveller." });
  }
});

router.patch("/crm/v1/travellers/:id", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const result = await patchTraveller(req.params.id, req.body ?? {}, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({
        error: result.error,
        duplicates: result.duplicates,
      });
      return;
    }
    const patchKeys = Object.keys(req.body ?? {});
    const qualificationKeys = new Set([
      "destinationLabel",
      "budgetBand",
      "departureDate",
      "travelersCount",
      "leadSource",
      "decisionMaker",
    ]);
    if (patchKeys.some((k) => qualificationKeys.has(k))) {
      await rescoreTravellerById(req.params.id, req.adminUser.username);
      const refreshed = await getTravellerById(req.params.id);
      res.json({ traveller: refreshed });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm traveller patch error", err);
    res.status(500).json({ error: "Could not update traveller." });
  }
});

router.post("/crm/v1/travellers/bulk", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { bulkPatchTravellers } = await import("./crm/crmTravellersBulk.js");
    const ids = req.body?.travellerIds ?? req.body?.ids ?? [];
    const result = await bulkPatchTravellers(ids, req.body ?? {}, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm travellers bulk error", err);
    res.status(500).json({ error: "Bulk update failed." });
  }
});

router.get("/crm/v1/travellers/:id/activities", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const activities = await listActivitiesForTraveller(req.params.id);
    res.json({ activities });
  } catch (err) {
    console.error("crm activities list error", err);
    res.status(500).json({ error: "Could not load activities." });
  }
});

router.get("/crm/v1/travellers/:id/journeys", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const journeys = await listJourneysForTraveller(req.params.id);
    res.json({ journeys });
  } catch (err) {
    console.error("crm journeys list error", err);
    res.status(500).json({ error: "Could not load journeys." });
  }
});

router.get("/crm/v1/travellers/:id/tasks", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const status = String(req.query.status ?? "active").trim() || "active";
    const tasks = await listCrmTasksForTraveller(req.params.id, { status });
    res.json({ tasks });
  } catch (err) {
    console.error("crm traveller tasks error", err);
    res.status(500).json({ error: "Could not load tasks." });
  }
});

router.get("/crm/v1/me/agent", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const result = await getCrmMeAgent(req.adminUser);
    if (result.error) {
      res.status(result.status ?? 500).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm me agent get error", err);
    res.status(500).json({ error: "Could not load agent profile." });
  }
});

router.patch("/crm/v1/me/agent", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const result = await patchCrmMeAgent(req.adminUser, req.body ?? {});
    if (result.error) {
      res.status(result.status ?? 500).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm me agent patch error", err);
    res.status(500).json({ error: "Could not update agent profile." });
  }
});

router.get("/crm/v1/journeys/by-deal/:dealId", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const journey = await getJourneyByLegacyDealId(req.params.dealId);
    if (!journey) {
      res.status(404).json({ error: "No journey for this deal." });
      return;
    }
    res.json({ journey });
  } catch (err) {
    console.error("crm journey by deal error", err);
    res.status(500).json({ error: "Could not load journey." });
  }
});

router.get("/crm/v1/journeys/:id", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const journey = await getJourneyById(req.params.id);
    if (!journey) {
      res.status(404).json({ error: "Journey not found." });
      return;
    }
    res.json({ journey });
  } catch (err) {
    console.error("crm journey get error", err);
    res.status(500).json({ error: "Could not load journey." });
  }
});

router.get("/crm/v1/journeys/:id/gates", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { getJourneyGatesByJourneyId } = await import("./crm/crmJourneyGates.js");
    const result = await getJourneyGatesByJourneyId(req.params.id);
    if (result.error) {
      res.status(result.status ?? 404).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm journey gates error", err);
    res.status(500).json({ error: "Could not evaluate journey gates." });
  }
});

router.get("/crm/v1/journeys/:id/activity-feed", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { getJourneyActivityFeed } = await import("./crm/crmJourneyHubFeed.js");
    const result = await getJourneyActivityFeed(req.params.id);
    if (result.error) {
      res.status(result.status ?? 404).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm journey activity feed error", err);
    res.status(500).json({ error: "Could not load activity feed." });
  }
});

router.patch("/crm/v1/journeys/:id", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { patchJourney } = await import("./crm/crmJourneyState.js");
    const result = await patchJourney(req.params.id, req.body ?? {}, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm journey patch error", err);
    res.status(500).json({ error: "Could not update journey." });
  }
});

router.post("/crm/v1/journeys/:id/sync-lifecycle", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const journey = await getJourneyById(req.params.id);
    if (!journey?.legacyDealId) {
      res.status(400).json({ error: "Journey has no linked deal." });
      return;
    }
    const { syncJourneyLifecycleForDeal } = await import("./crm/crmJourneyState.js");
    const updated = await syncJourneyLifecycleForDeal(
      journey.legacyDealId,
      req.adminUser.username,
    );
    res.json({ journey: updated });
  } catch (err) {
    console.error("crm journey sync error", err);
    res.status(500).json({ error: "Could not sync journey lifecycle." });
  }
});

router.post("/crm/v1/deals/:dealId/payment-schedule/ensure", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { ensurePaymentScheduleForDeal } = await import("./crm/crmPaymentSchedule.js");
    const result = await ensurePaymentScheduleForDeal(req.params.dealId);
    res.json(result);
  } catch (err) {
    console.error("crm payment schedule error", err);
    res.status(500).json({ error: "Could not build payment schedule." });
  }
});

router.get("/crm/v1/journeys/:id/changes-feed", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { getJourneyChangesFeed } = await import("./crm/crmJourneyHubFeed.js");
    const result = await getJourneyChangesFeed(req.params.id);
    if (result.error) {
      res.status(result.status ?? 404).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm journey changes feed error", err);
    res.status(500).json({ error: "Could not load changes feed." });
  }
});

router.get("/crm/v1/journeys/:id/post-trip", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { getJourneyPostTrip } = await import("./crm/crmJourneyPostTrip.js");
    const result = await getJourneyPostTrip(req.params.id);
    if (result.error) {
      res.status(result.status ?? 404).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm journey post-trip get error", err);
    res.status(500).json({ error: "Could not load post-trip." });
  }
});

router.put("/crm/v1/journeys/:id/feedback", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { upsertJourneyFeedback } = await import("./crm/crmJourneyPostTrip.js");
    const result = await upsertJourneyFeedback(
      req.params.id,
      req.body ?? {},
      req.adminUser.username,
    );
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm journey feedback error", err);
    res.status(500).json({ error: "Could not save feedback." });
  }
});

router.post("/crm/v1/journeys/:id/close", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { closeJourneyPostTrip } = await import("./crm/crmJourneyPostTrip.js");
    const result = await closeJourneyPostTrip(req.params.id, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm journey close error", err);
    res.status(500).json({ error: "Could not close journey." });
  }
});

router.get("/crm/v1/journeys/:id/change-requests", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { listJourneyChangeRequests } = await import("./crm/crmJourneyPostTrip.js");
    const changes = await listJourneyChangeRequests(req.params.id);
    res.json({ changes });
  } catch (err) {
    console.error("crm journey change requests list error", err);
    res.status(500).json({ error: "Could not load change requests." });
  }
});

router.post("/crm/v1/journeys/:id/change-requests", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { createJourneyChangeRequest } = await import("./crm/crmJourneyPostTrip.js");
    const result = await createJourneyChangeRequest(
      req.params.id,
      req.body ?? {},
      req.adminUser.username,
    );
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  } catch (err) {
    console.error("crm journey change request create error", err);
    res.status(500).json({ error: "Could not create change request." });
  }
});

router.patch("/crm/v1/journey-change-requests/:changeId", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { patchJourneyChangeRequest } = await import("./crm/crmJourneyPostTrip.js");
    const result = await patchJourneyChangeRequest(
      req.params.changeId,
      req.body ?? {},
      req.adminUser.username,
    );
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm journey change request patch error", err);
    res.status(500).json({ error: "Could not update change request." });
  }
});

router.get("/crm/v1/departures/board", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { getDeparturesBoard } = await import("./crm/crmDepartures.js");
    const board = await getDeparturesBoard();
    res.json(board);
  } catch (err) {
    console.error("crm departures board error", err);
    res.status(500).json({ error: "Could not load departures board." });
  }
});

router.get("/crm/v1/trip-issues", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { listTripIssues } = await import("./crm/crmJourneyTripIssues.js");
    const journeyId = req.query.journeyId ? String(req.query.journeyId) : undefined;
    const status = req.query.status ? String(req.query.status) : undefined;
    const openOnly = req.query.openOnly === "1" || req.query.openOnly === "true";
    const issues = await listTripIssues({ journeyId, status, openOnly });
    res.json({ issues });
  } catch (err) {
    console.error("crm trip issues list error", err);
    res.status(500).json({ error: "Could not load trip issues." });
  }
});

router.get("/crm/v1/trip-issues/:issueId", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { getTripIssueById } = await import("./crm/crmJourneyTripIssues.js");
    const issue = await getTripIssueById(req.params.issueId);
    if (!issue) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    res.json({ issue });
  } catch (err) {
    console.error("crm trip issue get error", err);
    res.status(500).json({ error: "Could not load trip issue." });
  }
});

router.post("/crm/v1/trip-issues", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { createTripIssue } = await import("./crm/crmJourneyTripIssues.js");
    const result = await createTripIssue(req.body ?? {}, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  } catch (err) {
    console.error("crm trip issue create error", err);
    res.status(500).json({ error: "Could not log trip issue." });
  }
});

router.patch("/crm/v1/trip-issues/:issueId", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { patchTripIssue } = await import("./crm/crmJourneyTripIssues.js");
    const result = await patchTripIssue(req.params.issueId, req.body ?? {}, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm trip issue patch error", err);
    res.status(500).json({ error: "Could not update trip issue." });
  }
});

router.get("/crm/v1/journeys/:id/co-travellers", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { listCoTravellers } = await import("./crm/crmJourneyCoTravellers.js");
    const coTravellers = await listCoTravellers(req.params.id);
    res.json({ coTravellers });
  } catch (err) {
    console.error("crm co-travellers list error", err);
    res.status(500).json({ error: "Could not load co-travellers." });
  }
});

router.put("/crm/v1/journeys/:id/co-travellers", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { replaceCoTravellers } = await import("./crm/crmJourneyCoTravellers.js");
    const result = await replaceCoTravellers(
      req.params.id,
      req.body?.coTravellers ?? req.body ?? [],
      req.adminUser.username,
    );
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm co-travellers save error", err);
    res.status(500).json({ error: "Could not save co-travellers." });
  }
});

router.post("/crm/v1/journeys", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const body = req.body ?? {};
    if (!body.ownerId) body.ownerId = req.adminUser.username;
    const result = await createJourney({ ...body, actorId: req.adminUser.username });
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  } catch (err) {
    console.error("crm journey create error", err);
    res.status(500).json({ error: "Could not create journey." });
  }
});

router.get("/crm/v1/travellers", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    await syncTravellersFromDeals();
    const scope = String(req.query.scope ?? "me").trim();
    if (scope === "team") {
      if (!(await assertCrmCapability(req.adminUser, "manage_team_travellers", res))) return;
    }
    let ownerIds = [req.adminUser.username];
    if (scope === "team") {
      const { getCrmProfileForAdminUser, teamMemberUsernames } = await import(
        "./crm/crmPermissions.js"
      );
      const profile = await getCrmProfileForAdminUser(req.adminUser);
      if (profile?.teamId) {
        const team = await teamMemberUsernames(profile.teamId);
        if (team.length) ownerIds = team;
      }
    } else {
      const owner = String(req.query.owner ?? req.adminUser.username).trim();
      if (owner) ownerIds = [owner];
    }
    const travellers = await listTravellers({ ownerIds });
    const enriched = await enrichTravellerListItems(travellers);
    res.json({ travellers: enriched });
  } catch (err) {
    console.error("crm travellers list error", err);
    res.status(500).json({ error: "Could not list travellers." });
  }
});

router.get("/crm/v1/deals/:dealId/traveller", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    await syncTravellersFromDeals();
    const traveller = await getTravellerByLegacyDealId(req.params.dealId);
    if (!traveller) {
      res.status(404).json({ error: "Traveller not synced for this deal yet." });
      return;
    }
    res.json({ traveller });
  } catch (err) {
    console.error("crm traveller by deal error", err);
    res.status(500).json({ error: "Could not load traveller." });
  }
});

router.get("/crm/v1/travellers/:id", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const traveller = await getTravellerById(req.params.id);
    if (!traveller) {
      res.status(404).json({ error: "Traveller not found." });
      return;
    }
    const enriched = await enrichTravellerListItem(traveller);
    res.json({ traveller: enriched });
  } catch (err) {
    console.error("crm traveller get error", err);
    res.status(500).json({ error: "Could not load traveller." });
  }
});

router.post("/crm/v1/travellers/:id/disposition", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const result = await applyTravellerDisposition(req.params.id, req.body ?? {}, req.adminUser);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm disposition error", err);
    res.status(500).json({ error: "Could not save disposition." });
  }
});

router.get("/crm/v1/tasks", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const scope = String(req.query.scope ?? "me").trim() === "team" ? "team" : "me";
    const ownerOverride = String(req.query.owner ?? "").trim();
    const status = String(req.query.status ?? "active").trim() || "active";
    const overdue = String(req.query.overdue ?? "").trim() === "1";
    const dueBefore = overdue ? new Date().toISOString() : null;
    let ownerIds = ownerOverride ? [ownerOverride] : await resolveTaskOwnerIds(req.adminUser, scope);
    const tasks = await listCrmTasks({
      ownerIds,
      status,
      dueBefore,
    });
    res.json({ tasks, scope });
  } catch (err) {
    console.error("crm tasks list error", err);
    res.status(500).json({ error: "Could not load tasks." });
  }
});

router.post("/crm/v1/tasks", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const result = await createCrmTask(req.body ?? {}, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm task create error", err);
    res.status(500).json({ error: "Could not create task." });
  }
});

router.get("/crm/v1/tasks/:id", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const task = await getCrmTaskById(req.params.id);
    if (!task) {
      res.status(404).json({ error: "Task not found." });
      return;
    }
    res.json({ task });
  } catch (err) {
    console.error("crm task get error", err);
    res.status(500).json({ error: "Could not load task." });
  }
});

router.post("/crm/v1/tasks/:id/complete", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const result = await completeCrmTaskWithDisposition(
      req.params.id,
      req.body ?? {},
      req.adminUser,
    );
    if (result.error) {
      res.status(result.status ?? 400).json({
        error: result.error,
        requiresDisposition: result.requiresDisposition,
      });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm task complete error", err);
    res.status(500).json({ error: "Could not complete task." });
  }
});

router.post("/crm/v1/tasks/:id/cancel", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const result = await cancelCrmTask(req.params.id, {
      actorId: req.adminUser?.username ?? "",
      reason: req.body?.reason ?? "",
    });
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm task cancel error", err);
    res.status(500).json({ error: "Could not cancel task." });
  }
});

router.get("/crm/v1/pipeline", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    res.json({ pipeline: await getCrmPipelineConfig() });
  } catch (err) {
    console.error("crm pipeline get error", err);
    res.status(500).json({ error: "Could not load pipeline." });
  }
});

router.patch("/crm/v1/pipeline", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const pipeline = await setCrmPipelineConfig(req.body?.pipeline ?? req.body);
    res.json({ pipeline });
  } catch (err) {
    console.error("crm pipeline patch error", err);
    res.status(500).json({ error: "Could not update pipeline." });
  }
});

router.get("/crm/v1/settings/lead-score", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    res.json({ weights: await getLeadScoreWeights() });
  } catch (err) {
    console.error("crm lead score get error", err);
    res.status(500).json({ error: "Could not load scoring weights." });
  }
});

router.patch("/crm/v1/settings/lead-score", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const weights = await setLeadScoreWeights(req.body?.weights ?? req.body);
    res.json({ weights });
  } catch (err) {
    console.error("crm lead score patch error", err);
    res.status(500).json({ error: "Could not update scoring weights." });
  }
});

router.get("/crm/v1/settings/sla", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const { getCrmSlaConfig } = await import("./crm/crmSlaConfig.js");
    res.json({ sla: await getCrmSlaConfig() });
  } catch (err) {
    console.error("crm sla get error", err);
    res.status(500).json({ error: "Could not load SLA config." });
  }
});

router.patch("/crm/v1/settings/sla", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const { setCrmSlaConfig } = await import("./crm/crmSlaConfig.js");
    const sla = await setCrmSlaConfig(req.body?.sla ?? req.body);
    res.json({ sla });
  } catch (err) {
    console.error("crm sla patch error", err);
    res.status(500).json({ error: "Could not update SLA config." });
  }
});

router.get("/crm/v1/settings/hours", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const { getCrmBusinessHours } = await import("./crm/crmBusinessHours.js");
    res.json({ hours: await getCrmBusinessHours() });
  } catch (err) {
    console.error("crm hours get error", err);
    res.status(500).json({ error: "Could not load hours." });
  }
});

router.patch("/crm/v1/settings/hours", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const { setCrmBusinessHours } = await import("./crm/crmBusinessHours.js");
    const result = await setCrmBusinessHours(req.body?.hours ?? req.body);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm hours patch error", err);
    res.status(500).json({ error: "Could not update hours." });
  }
});

router.get("/crm/v1/settings/policies", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const { getCrmOpsPolicies } = await import("./crm/crmOpsPolicies.js");
    res.json({ policies: await getCrmOpsPolicies() });
  } catch (err) {
    console.error("crm policies get error", err);
    res.status(500).json({ error: "Could not load policies." });
  }
});

router.patch("/crm/v1/settings/policies", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const { setCrmOpsPolicies } = await import("./crm/crmOpsPolicies.js");
    const result = await setCrmOpsPolicies(req.body?.policies ?? req.body, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm policies patch error", err);
    res.status(500).json({ error: "Could not update policies." });
  }
});

router.get("/crm/v1/settings/leave", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const { getCrmLeaveAdmin } = await import("./crm/crmLeaveAdmin.js");
    res.json({ leave: await getCrmLeaveAdmin() });
  } catch (err) {
    console.error("crm leave settings get error", err);
    res.status(500).json({ error: "Could not load leave settings." });
  }
});

router.get("/crm/v1/settings/leave/roster", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const horizonDays = req.query.horizonDays ? Number(req.query.horizonDays) : 21;
    const { listCrmLeaveRoster } = await import("./crm/crmLeaveAdmin.js");
    res.json(await listCrmLeaveRoster({ horizonDays }));
  } catch (err) {
    console.error("crm leave roster error", err);
    res.status(500).json({ error: "Could not load leave roster." });
  }
});

router.patch("/crm/v1/settings/leave", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const { setCrmLeaveAdmin } = await import("./crm/crmLeaveAdmin.js");
    const result = await setCrmLeaveAdmin(req.body?.leave ?? req.body);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm leave settings patch error", err);
    res.status(500).json({ error: "Could not update leave settings." });
  }
});

router.post("/crm/v1/travellers/rescore", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const result = await rescoreAllTravellers(req.adminUser.username);
    res.json(result);
  } catch (err) {
    console.error("crm rescore error", err);
    res.status(500).json({ error: "Rescore failed." });
  }
});

router.get("/crm/v1/automations", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    res.json({ automations: await listAutomationDefinitions() });
  } catch (err) {
    console.error("crm automations list error", err);
    res.status(500).json({ error: "Could not load automations." });
  }
});

router.patch("/crm/v1/automations/:code", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const result = await patchAutomationDefinition(req.params.code, req.body ?? {}, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm automation patch error", err);
    res.status(500).json({ error: "Could not update automation." });
  }
});

router.get("/crm/v1/automation-runs", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const payload = await listAutomationRuns({
      code: req.query.code,
      limit: req.query.limit,
      offset: req.query.offset,
    });
    res.json(payload);
  } catch (err) {
    console.error("crm automation runs error", err);
    res.status(500).json({ error: "Could not load automation runs." });
  }
});

router.get("/crm/v1/message-templates", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    res.json({ templates: await listMessageTemplates() });
  } catch (err) {
    console.error("crm message templates error", err);
    res.status(500).json({ error: "Could not load message templates." });
  }
});

router.patch("/crm/v1/message-templates/:code", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const result = await patchMessageTemplate(req.params.code, req.body ?? {});
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm message template patch error", err);
    res.status(500).json({ error: "Could not update template." });
  }
});

router.get("/crm/v1/automation-pauses", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    res.json({
      pauses: await listAutomationPauses({
        code: req.query.code,
        scopeType: req.query.scopeType,
        scopeId: req.query.scopeId,
      }),
    });
  } catch (err) {
    console.error("crm automation pauses list error", err);
    res.status(500).json({ error: "Could not load pauses." });
  }
});

router.post("/crm/v1/automation-pauses", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const result = await upsertAutomationPause(req.body ?? {}, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm automation pause upsert error", err);
    res.status(500).json({ error: "Could not save pause." });
  }
});

router.get("/crm/v1/integrations/status", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    res.json(await getCrmIntegrationsStatus());
  } catch (err) {
    console.error("crm integrations status error", err);
    res.status(500).json({ error: "Could not load integrations." });
  }
});

router.delete("/crm/v1/automation-pauses", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const result = await deleteAutomationPause(req.body ?? {});
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm automation pause delete error", err);
    res.status(500).json({ error: "Could not remove pause." });
  }
});

router.post("/crm/v1/travellers/:id/rescore", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const result = await rescoreTravellerById(req.params.id, req.adminUser.username);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm traveller rescore error", err);
    res.status(500).json({ error: "Rescore failed." });
  }
});

router.get("/crm/v1/travellers/:id/handoff/suggest", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "qualify_leads", res))) return;
    const result = await suggestHandoffTargets(req.params.id);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm handoff suggest error", err);
    res.status(500).json({ error: "Could not suggest handoff." });
  }
});

router.post("/crm/v1/travellers/:id/handoff", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "qualify_leads", res))) return;
    const result = await initiateTravellerHandoff(req.params.id, req.body ?? {}, req.adminUser);
    if (result.error) {
      res.status(result.status ?? 400).json({
        error: result.error,
        qualification: result.qualification,
      });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm handoff error", err);
    res.status(500).json({ error: "Handoff failed." });
  }
});

router.post("/crm/v1/travellers/:id/handoff/accept", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const result = await acceptTravellerHandoff(req.params.id, req.adminUser);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm handoff accept error", err);
    res.status(500).json({ error: "Could not accept handoff." });
  }
});

router.post("/crm/v1/travellers/:id/handoff/reject", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const result = await rejectTravellerHandoff(req.params.id, req.body ?? {}, req.adminUser);
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm handoff reject error", err);
    res.status(500).json({ error: "Could not send back handoff." });
  }
});

router.post("/crm/v1/travellers/:id/merge", async (req, res) => {
  try {
    const duplicateId = String(req.body?.duplicateTravellerId ?? req.body?.mergeTravellerId ?? "").trim();
    if (!duplicateId) {
      res.status(400).json({ error: "duplicateTravellerId is required." });
      return;
    }
    const result = await mergeTravellersIntoPrimary(
      req.params.id,
      duplicateId,
      req.adminUser.username,
    );
    if (result.error) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm traveller merge error", err);
    res.status(500).json({ error: "Could not merge travellers." });
  }
});

router.get("/crm/workflow", async (_req, res) => {
  try {
    res.json(await getDealWorkflowMeta());
  } catch (err) {
    console.error("crm workflow meta error", err);
    res.status(500).json({ error: "Could not load workflow." });
  }
});

router.get("/crm/agents", async (_req, res) => {
  try {
    const agents = await listCrmAgentsForAdmin();
    res.json({ agents });
  } catch (err) {
    console.error("crm agents error", err);
    res.status(500).json({ error: "Could not load CRM agents." });
  }
});

router.get("/crm/settings/agents", async (req, res) => {
  try {
    const data = await listCrmAgentSettings();
    res.json(data);
  } catch (err) {
    console.error("crm agent settings list error", err);
    res.status(500).json({ error: "Could not load CRM agent settings." });
  }
});

router.patch("/crm/settings/agents/:id", async (req, res) => {
  if (!hasAdminPermission(req.adminUser, "users")) {
    res.status(403).json({ error: "User management permission required." });
    return;
  }
  try {
    const result = await patchCrmAgentSettings(req.params.id, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm agent settings patch error", err);
    res.status(500).json({ error: "Could not update CRM agent." });
  }
});

router.get("/crm/settings/pools", async (req, res) => {
  try {
    const { listAssignmentPools } = await import("./crmAssignmentPools.js");
    const pools = await listAssignmentPools();
    res.json({ pools });
  } catch (err) {
    console.error("crm assignment pools error", err);
    res.status(500).json({ error: "Could not load assignment pools." });
  }
});

router.get("/crm/settings/auto-assign", async (req, res) => {
  if (!hasAdminPermission(req.adminUser, "users")) {
    res.status(403).json({ error: "User management permission required." });
    return;
  }
  try {
    const data = await listCrmAgentSettings();
    res.json({ autoAssign: data.autoAssign });
  } catch (err) {
    console.error("crm auto-assign settings get error", err);
    res.status(500).json({ error: "Could not load auto-assign settings." });
  }
});

router.patch("/crm/settings/auto-assign", async (req, res) => {
  if (!hasAdminPermission(req.adminUser, "users")) {
    res.status(403).json({ error: "User management permission required." });
    return;
  }
  try {
    const result = await patchCrmAutoAssignSettings(req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm auto-assign settings patch error", err);
    res.status(500).json({ error: "Could not update auto-assign settings." });
  }
});

router.get("/crm/deals", async (req, res) => {
  try {
    const profile = await getCrmProfileForAdminUser(req.adminUser);
    if (profile?.crmRole === "lqe") {
      res.status(403).json({
        error: "Lead qualification experts use Traveller leads only (no deals or quotes).",
      });
      return;
    }
    const deals = await listDeals({
      status: req.query.status,
      q: req.query.q,
      channel: req.query.channel,
    });
    res.json({ deals });
  } catch (err) {
    console.error("admin crm deals error", err);
    res.status(500).json({ error: "Could not load deals." });
  }
});

router.get("/crm/attribution/summary", async (_req, res) => {
  try {
    res.json(await getLeadAttributionSummary());
  } catch (err) {
    console.error("crm attribution summary error", err);
    res.status(500).json({ error: "Could not load attribution summary." });
  }
});

router.get("/crm/customers/search", async (req, res) => {
  try {
    const { searchCustomers } = await import("./customerSearch.js");
    const result = await searchCustomers(req.query.q ?? req.query.query ?? "");
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("crm customer search error", err);
    res.status(500).json({ error: "Could not search customers." });
  }
});

router.post("/crm/deals", async (req, res) => {
  try {
    const result = await createManualDeal(req.body ?? {});
    if (result.error) {
      res.status(result.status).json({
        error: result.error,
        duplicates: result.duplicates,
      });
      return;
    }
    res.status(result.status).json(result);
    const { dealId, intakeIdempotencyPrefix } = result;
    if (dealId && intakeIdempotencyPrefix) {
      setImmediate(() => {
        import("./crm/crmAutomationIntake.js")
          .then(({ runTravellerIntakeAutomations }) =>
            runTravellerIntakeAutomations({
              dealId,
              idempotencyPrefix: intakeIdempotencyPrefix,
            }),
          )
          .catch((err) => console.error("CRM intake automations failed", dealId, err));
      });
    }
  } catch (err) {
    console.error("admin crm create deal error", err);
    res.status(500).json({ error: "Could not create lead." });
  }
});

router.get("/crm/travelers/lookup", async (req, res) => {
  try {
    const q = String(req.query.q ?? req.query.query ?? "").trim();
    const result = await searchTravelersForWallet(q);
    const travelers = await Promise.all(
      result.travelers.map(async (t) => {
        const wallet = await getTravelerWalletSummary(t.id);
        const { ensureReferralCodeForUser } = await import("./referralCodes.js");
        const referralCode = t.referralCode || (await ensureReferralCodeForUser(t.id)) || "";
        return {
          ...t,
          referralCode,
          balanceInr: wallet.balanceInr ?? 0,
        };
      }),
    );
    res.json({ travelers });
  } catch (err) {
    console.error("crm traveler lookup error", err);
    res.status(500).json({ error: "Could not look up traveler." });
  }
});

router.get("/crm/referrals/validate", async (req, res) => {
  try {
    const { findUserByReferralCode } = await import("./referralCodes.js");
    const code = req.query.code ?? "";
    const result = await findUserByReferralCode(code);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ valid: true, referrer: result.user });
  } catch (err) {
    console.error("crm referral validate error", err);
    res.status(500).json({ error: "Could not validate referral code." });
  }
});

router.get("/crm/deals/tasks", async (req, res) => {
  try {
    const tasks = await listDealTasks({
      assignedTo: req.query.assignedTo,
      overdue: req.query.overdue,
    });
    res.json({ tasks });
  } catch (err) {
    console.error("admin crm deal tasks error", err);
    res.status(500).json({ error: "Could not load tasks." });
  }
});

router.get("/crm/deals/at-risk", async (_req, res) => {
  try {
    const deals = await listAtRiskDeals();
    res.json({ deals });
  } catch (err) {
    console.error("admin crm at-risk error", err);
    res.status(500).json({ error: "Could not load at-risk deals." });
  }
});

router.get("/crm/deals/tasks/overdue-count", async (req, res) => {
  try {
    const count = await countOverdueTasks(String(req.query.assignedTo ?? ""));
    res.json({ count });
  } catch (err) {
    console.error("admin crm overdue count error", err);
    res.status(500).json({ error: "Could not count overdue tasks." });
  }
});

router.get("/crm/deals/:id", async (req, res) => {
  try {
    const detail = await getDealDetail(req.params.id);
    if (!detail) {
      res.status(404).json({ error: "Deal not found." });
      return;
    }
    res.json(detail);
  } catch (err) {
    console.error("admin crm deal detail error", err);
    res.status(500).json({ error: "Could not load deal." });
  }
});

router.post("/crm/deals/:id/transition", async (req, res) => {
  try {
    const prepared = await prepareAdminDealTransition(
      req.params.id,
      req.body ?? {},
      req.adminUser,
    );
    if (prepared.error) {
      res.status(prepared.status ?? 400).json({ error: prepared.error });
      return;
    }
    if (prepared.alreadyApplied) {
      const detail = await getDealDetail(req.params.id);
      res.json(detail);
      return;
    }
    const result = await transitionDeal(req.params.id, prepared.dealBody ?? req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("admin crm deal transition error", err);
    const detail = err instanceof Error ? err.message : String(err);
    res.status(500).json({
      error: "Could not transition deal.",
      detail: process.env.VERCEL_ENV === "production" ? undefined : detail,
    });
  }
});

router.post("/crm/deals/:id/communications", async (req, res) => {
  try {
    const result = await logDealCommunication(req.params.id, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("admin crm communication error", err);
    res.status(500).json({ error: "Could not log communication." });
  }
});

router.patch("/crm/deals/:id", async (req, res) => {
  try {
    const result = await patchDeal(req.params.id, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("admin crm deal patch error", err);
    res.status(500).json({ error: "Could not update deal." });
  }
});

router.post("/crm/deals/:id/itinerary", async (req, res) => {
  try {
    const { createBookingForCrmDeal } = await import("./bookings.js");
    const result = await createBookingForCrmDeal(req.params.id, req.body ?? {}, {
      adminId: req.adminUser?.id ?? null,
    });
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    const detail = await getDealDetail(req.params.id);
    res.status(result.status).json({
      bookingId: result.booking.id,
      booking: result.booking,
      option: result.option,
      detail,
    });
  } catch (err) {
    console.error("admin crm deal itinerary error", err);
    const message =
      err instanceof Error && /date|timestamp/i.test(err.message)
        ? "Invalid departure date on this lead. Update the date (YYYY-MM-DD) and try again."
        : "Could not create itinerary.";
    res.status(500).json({ error: message });
  }
});

router.post("/crm/deals/:dealId/itinerary-options/:optionId/select", async (req, res) => {
  try {
    const { selectDealItineraryOption } = await import("./dealItineraryOptions.js");
    const result = await selectDealItineraryOption(req.params.dealId, req.params.optionId);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ detail: await getDealDetail(req.params.dealId) });
  } catch (err) {
    console.error("admin crm select itinerary option error", err);
    res.status(500).json({ error: "Could not set primary itinerary." });
  }
});

router.post("/crm/deals/:dealId/itinerary-options/:optionId/shared", async (req, res) => {
  try {
    const { recordDealItineraryOptionShared } = await import("./dealItineraryOptions.js");
    const result = await recordDealItineraryOptionShared(req.params.dealId, req.params.optionId);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ detail: await getDealDetail(req.params.dealId) });
  } catch (err) {
    console.error("admin crm itinerary option shared error", err);
    res.status(500).json({ error: "Could not record share." });
  }
});

router.post("/crm/deals/:dealId/itinerary-options/:optionId/archive", async (req, res) => {
  try {
    const { archiveDealItineraryOption } = await import("./dealItineraryOptions.js");
    const result = await archiveDealItineraryOption(req.params.dealId, req.params.optionId);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ detail: await getDealDetail(req.params.dealId) });
  } catch (err) {
    console.error("admin crm archive itinerary option error", err);
    res.status(500).json({ error: "Could not archive itinerary option." });
  }
});

router.post("/crm/deals/:id/proposals/revise", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { createDealProposalRevision } = await import("./dealProposals.js");
    const result = await createDealProposalRevision(req.params.id, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  } catch (err) {
    console.error("create proposal revision error", err);
    res.status(500).json({ error: "Could not start quote revision." });
  }
});

router.post("/crm/deals/:id/proposals", async (req, res) => {
  try {
    const { createDealProposal } = await import("./dealProposals.js");
    const result = await createDealProposal(req.params.id, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    const detail = await getDealDetail(req.params.id);
    res.status(201).json({ ...result, detail });
  } catch (err) {
    console.error("create proposal error", err);
    res.status(500).json({ error: "Could not create proposal." });
  }
});

router.post("/crm/deals/:dealId/proposals/:proposalId/send", async (req, res) => {
  try {
    const { sendDealProposal } = await import("./dealProposals.js");
    const result = await sendDealProposal(req.params.dealId, req.params.proposalId);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ...result, detail: await getDealDetail(req.params.dealId) });
  } catch (err) {
    console.error("send proposal error", err);
    res.status(500).json({ error: "Could not send proposal." });
  }
});

router.post("/crm/deals/:dealId/proposals/:proposalId/accept", async (req, res) => {
  try {
    const { acceptDealProposal } = await import("./dealProposals.js");
    const result = await acceptDealProposal(req.params.dealId, req.params.proposalId);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ...result, detail: await getDealDetail(req.params.dealId) });
  } catch (err) {
    console.error("accept proposal error", err);
    res.status(500).json({ error: "Could not accept proposal." });
  }
});

router.patch("/crm/deals/:dealId/proposals/:proposalId/commercial", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { patchDealProposalCommercial } = await import("./dealProposals.js");
    const result = await patchDealProposalCommercial(
      req.params.dealId,
      req.params.proposalId,
      req.body ?? {},
    );
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ...result, detail: await getDealDetail(req.params.dealId) });
  } catch (err) {
    console.error("patch proposal commercial error", err);
    res.status(500).json({ error: "Could not update quote commercial." });
  }
});

router.patch("/crm/v1/deals/:dealId/quote/options", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { patchCrmQuoteOptionAmounts } = await import("./crm/crmQuotes.js");
    const result = await patchCrmQuoteOptionAmounts(req.params.dealId, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.bundle);
  } catch (err) {
    console.error("crm quote options patch error", err);
    res.status(500).json({ error: "Could not update quote options." });
  }
});

router.get("/crm/v1/deals/:dealId/portal-uploads", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { listPortalUploadsForDeal } = await import("./travelerPortal.js");
    const { mapPortalUploadForStaff } = await import("./crm/crmPortalHygiene.js");
    const uploads = (await listPortalUploadsForDeal(req.params.dealId)).map((u) =>
      mapPortalUploadForStaff(u),
    );
    res.json({ uploads });
  } catch (err) {
    console.error("crm portal uploads list error", err);
    res.status(500).json({ error: "Could not load portal uploads." });
  }
});

router.patch("/crm/v1/deals/:dealId/portal-uploads/:uploadId", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { patchTravelerPortalUpload } = await import("./travelerPortal.js");
    const result = await patchTravelerPortalUpload(req.params.uploadId, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    const upload = result.upload;
    if (upload?.dealId && upload?.status) {
      void (async () => {
        try {
          const { runAutomation } = await import("./crm/crmAutomationEngine.js");
          const code = upload.status === "accepted" ? "E2" : "E4";
          await runAutomation(code, {
            triggerKind: "event",
            idempotencyKey: `${code}:${upload.id}:${upload.status}`,
            ctx: {
              dealId: upload.dealId,
              documentType: upload.documentType,
              reviewerNote: upload.reviewerNote,
            },
          });
        } catch (automationErr) {
          console.error("portal upload review automation error", automationErr);
        }
      })();
    }
    res.json(result);
  } catch (err) {
    console.error("crm portal upload patch error", err);
    res.status(500).json({ error: "Could not update portal upload." });
  }
});

router.get("/crm/v1/deals/:dealId/quote", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const dealId = req.params.dealId;
    const { backfillCrmQuotesForDeal, getCrmQuoteBundleForDeal } = await import(
      "./crm/crmQuotes.js"
    );
    let bundle = await getCrmQuoteBundleForDeal(dealId);
    if (!bundle) {
      await backfillCrmQuotesForDeal(dealId);
      bundle = await getCrmQuoteBundleForDeal(dealId);
    }
    if (!bundle) {
      res.status(404).json({ error: "No CRM quote for this deal yet." });
      return;
    }
    res.json(bundle);
  } catch (err) {
    console.error("crm deal quote bundle error", err);
    res.status(500).json({ error: "Could not load quote." });
  }
});

router.get("/crm/v1/quote-approvals", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { listPendingQuoteApprovals } = await import("./dealProposals.js");
    const approvals = await listPendingQuoteApprovals();
    res.json({ approvals });
  } catch (err) {
    console.error("quote approvals list error", err);
    res.status(500).json({ error: "Could not load quote approvals." });
  }
});

router.post("/crm/v1/quote-approvals/:proposalId/resolve", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "manage_team_travellers", res))) return;
    const { resolveQuoteApproval } = await import("./dealProposals.js");
    const result = await resolveQuoteApproval(req.params.proposalId, req.body ?? {}, req.adminUser.username);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("quote approval resolve error", err);
    res.status(500).json({ error: "Could not resolve quote approval." });
  }
});

router.post("/crm/deals/:id/payments", async (req, res) => {
  try {
    const { createDealPaymentLink } = await import("./dealPayments.js");
    const result = await createDealPaymentLink(req.params.id, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ ...result, detail: await getDealDetail(req.params.id) });
  } catch (err) {
    console.error("create payment link error", err);
    res.status(500).json({ error: "Could not create payment link." });
  }
});

router.post("/crm/deals/:dealId/payments/:paymentId/mark-paid", async (req, res) => {
  try {
    const { markDealPaymentPaid } = await import("./dealPayments.js");
    const result = await markDealPaymentPaid(req.params.paymentId, "admin");
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ...result, detail: await getDealDetail(req.params.dealId) });
  } catch (err) {
    console.error("mark paid error", err);
    res.status(500).json({ error: "Could not mark payment." });
  }
});

router.get("/crm/trip-operations/workflow", async (_req, res) => {
  try {
    const { getTripOperationsWorkflowMeta } = await import("./tripOperations.js");
    res.json(getTripOperationsWorkflowMeta());
  } catch (err) {
    res.status(500).json({ error: "Could not load workflow." });
  }
});

router.get("/crm/trip-operations", async (req, res) => {
  try {
    const { listTripOperations } = await import("./tripOperations.js");
    const ops = await listTripOperations({ status: req.query.status });
    res.json({ tripOperations: ops });
  } catch (err) {
    console.error("list trip ops error", err);
    res.status(500).json({ error: "Could not load trip operations." });
  }
});

router.get("/crm/trip-operations/:id", async (req, res) => {
  try {
    const { getTripOperationDetail } = await import("./tripOperations.js");
    const detail = await getTripOperationDetail(req.params.id);
    if (!detail) {
      res.status(404).json({ error: "Not found." });
      return;
    }
    res.json(detail);
  } catch (err) {
    console.error("trip op detail error", err);
    res.status(500).json({ error: "Could not load trip operation." });
  }
});

router.post("/crm/trip-operations/:id/transition", async (req, res) => {
  try {
    const { transitionTripOperation } = await import("./tripOperations.js");
    const result = await transitionTripOperation(req.params.id, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("trip op transition error", err);
    res.status(500).json({ error: "Could not update trip operation." });
  }
});

router.patch("/crm/trip-operations/:id", async (req, res) => {
  try {
    const { patchTripOperation } = await import("./tripOperations.js");
    const result = await patchTripOperation(req.params.id, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("trip op patch error", err);
    res.status(500).json({ error: "Could not patch trip operation." });
  }
});

router.get("/crm/ops-tasks", async (req, res) => {
  try {
    const { listOpsTasks } = await import("./opsTasks.js");
    const tasks = await listOpsTasks({
      tripOperationId: req.query.tripOperationId,
      status: req.query.status,
      overdue: req.query.overdue,
    });
    res.json({ tasks });
  } catch (err) {
    console.error("ops tasks list error", err);
    res.status(500).json({ error: "Could not load ops tasks." });
  }
});

router.post("/crm/ops-tasks/:id/complete", async (req, res) => {
  try {
    const { completeOpsTask } = await import("./opsTasks.js");
    const result = await completeOpsTask(req.params.id, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Could not complete task." });
  }
});

router.post("/crm/trip-operations/:id/ops-action", async (req, res) => {
  try {
    const { runOpsAction } = await import("./opsPipeline.js");
    const action = String(req.body?.action ?? "").trim();
    const result = await runOpsAction(req.params.id, action, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("ops action error", err);
    res.status(500).json({ error: "Ops action failed." });
  }
});

router.post("/crm/trip-operations/:id/installments", async (req, res) => {
  try {
    const { createInstallment } = await import("./opsInstallments.js");
    const result = await createInstallment(req.params.id, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Could not add installment." });
  }
});

router.post("/crm/ops-installments/:id/mark-paid", async (req, res) => {
  try {
    const { markInstallmentPaid } = await import("./opsInstallments.js");
    const result = await markInstallmentPaid(req.params.id, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Could not mark installment paid." });
  }
});

router.post("/crm/ops-installments/:id/verify-bank-transfer", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "manage_team_travellers", res))) return;
    const { verifyInstallmentBankTransfer } = await import("./opsInstallments.js");
    const result = await verifyInstallmentBankTransfer(
      req.params.id,
      req.body ?? {},
      req.adminUser.username,
    );
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Could not verify bank transfer." });
  }
});

router.get("/crm/v1/journeys/:id/partner-lines", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { listPartnerLinesForJourney } = await import("./crm/crmJourneyPartners.js");
    const lines = await listPartnerLinesForJourney(req.params.id);
    res.json({ lines });
  } catch (err) {
    console.error("journey partner lines error", err);
    res.status(500).json({ error: "Could not load partner lines." });
  }
});

router.patch("/crm/v1/journeys/:id/partner-lines/:lineId", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { patchPartnerLine } = await import("./crm/crmJourneyPartners.js");
    const result = await patchPartnerLine(req.params.lineId, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("journey partner line patch error", err);
    res.status(500).json({ error: "Could not update partner line." });
  }
});

router.get("/crm/v1/settings/document-rules", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { getFm6DocumentRulesConfig } = await import("./crm/crmDocumentRules.js");
    const rules = await getFm6DocumentRulesConfig();
    res.json({ rules });
  } catch (err) {
    res.status(500).json({ error: "Could not load document rules." });
  }
});

router.patch("/crm/v1/settings/document-rules", async (req, res) => {
  try {
    if (!(await assertCrmCapability(req.adminUser, "crm_settings", res))) return;
    const { patchFm6DocumentRulesConfig } = await import("./crm/crmDocumentRules.js");
    const result = await patchFm6DocumentRulesConfig(req.body ?? {}, req.adminUser.username);
    const destKeys = Object.keys(req.body?.destinations ?? {});
    void (async () => {
      try {
        const { runAutomation } = await import("./crm/crmAutomationEngine.js");
        await runAutomation("E10", {
          triggerKind: "event",
          idempotencyKey: `E10:fm6:${Date.now()}`,
          ctx: { destinationSlug: destKeys[0] ?? "" },
        });
      } catch (err) {
        console.error("E10 destination rules automation error", err);
      }
    })();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Could not save document rules." });
  }
});

router.get("/crm/v1/deals/:dealId/document-rules", async (req, res) => {
  try {
    if (!(await assertCrmAccess(req.adminUser, res))) return;
    const { getDealById } = await import("./deals.js");
    const deal = await getDealById(req.params.dealId);
    const { resolveDocumentRulesForDestination } = await import("./crm/crmDocumentRules.js");
    const rules = await resolveDocumentRulesForDestination(
      deal?.destinationLabel ?? deal?.destination_label ?? "",
    );
    res.json({ rules });
  } catch (err) {
    res.status(500).json({ error: "Could not resolve document rules." });
  }
});

router.post("/crm/deals/:id/handover", async (req, res) => {
  try {
    const { handoverDealToTripOperations } = await import("./tripOperations.js");
    const result = await handoverDealToTripOperations(req.params.id, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("handover error", err);
    res.status(500).json({ error: "Could not hand over to operations." });
  }
});

/** @deprecated Use /crm/deals */
router.get("/crm/requests", async (req, res) => {
  try {
    const deals = await listDeals({ status: req.query.status, q: req.query.q });
    res.json({ requests: deals });
  } catch (err) {
    console.error("admin crm requests error", err);
    res.status(500).json({ error: "Could not load CRM requests." });
  }
});

router.get("/bookings", async (_req, res) => {
  try {
    const bookings = await listBookings();
    res.json({ bookings });
  } catch (err) {
    console.error("admin bookings error", err);
    res.status(500).json({ error: "Could not load bookings." });
  }
});

router.get("/bookings/:id/itinerary.pdf", async (req, res) => {
  try {
    const booking = await getBookingById(req.params.id);
    if (!booking) {
      res.status(404).json({ error: "Booking not found." });
      return;
    }
    await sendItineraryPdfResponse(res, booking);
  } catch (err) {
    console.error("admin booking itinerary pdf error", err);
    res.status(500).json({ error: "Could not generate itinerary PDF." });
  }
});

router.get("/bookings/:id", async (req, res) => {
  try {
    const booking = await getBookingById(req.params.id);
    if (!booking) {
      res.status(404).json({ error: "Booking not found." });
      return;
    }
    res.json({ booking });
  } catch (err) {
    console.error("admin booking fetch error", err);
    res.status(500).json({ error: "Could not load booking." });
  }
});

router.patch("/bookings/:id", async (req, res) => {
  try {
    const result = await updateBookingStatus(req.params.id, req.body?.status);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ booking: result.booking });
  } catch (err) {
    console.error("admin booking update error", err);
    res.status(500).json({ error: "Could not update booking." });
  }
});

router.put("/bookings/:id", async (req, res) => {
  try {
    const result = await updateBookingForAdmin(req.params.id, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ booking: result.booking });
  } catch (err) {
    console.error("admin booking itinerary update error", err);
    res.status(500).json({ error: "Could not update booking itinerary." });
  }
});

router.post("/bookings/:id/finalize-share", async (req, res) => {
  try {
    const result = await finalizeBookingShare(req.params.id);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ booking: result.booking });
  } catch (err) {
    console.error("admin booking finalize share error", err);
    res.status(500).json({ error: "Could not finalize share link." });
  }
});

router.get("/destination-profiles", (_req, res) => {
  res.json(getRawDestinationProfiles());
});

router.put("/destination-profiles", async (req, res) => {
  try {
    const result = await saveDestinationProfiles(req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ destinations: result.destinations });
  } catch (err) {
    console.error("admin destination profiles save error", err);
    res.status(500).json({ error: "Could not save destinations." });
  }
});

router.get("/property-profiles", (_req, res) => {
  res.json(getRawPropertyProfiles());
});

router.put("/property-profiles", async (req, res) => {
  try {
    const result = await savePropertyProfiles(req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ properties: result.properties });
  } catch (err) {
    console.error("admin property profiles save error", err);
    res.status(500).json({ error: "Could not save properties." });
  }
});

router.get("/catalog", (_req, res) => {
  res.json(getRawCatalog());
});

router.put("/catalog", async (req, res) => {
  try {
    const result = await saveCatalog(req.body);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.catalog);
  } catch (err) {
    console.error("admin catalog save error", err);
    res.status(500).json({ error: "Could not save catalog." });
  }
});

router.get("/itineraries", (_req, res) => {
  res.json({ templates: getItineraryTemplates() });
});

router.post(
  "/itineraries/import-pdf",
  uploadPdfMemory.single("pdf"),
  async (req, res) => {
    try {
      if (!req.file?.buffer?.length) {
        res.status(400).json({ error: "Upload a PDF file (field name: pdf)." });
        return;
      }
      const destinationSlug = String(req.body?.destinationSlug ?? "").trim();
      const contextNotes = String(req.body?.contextNotes ?? "").trim();
      const packageTitle = String(req.body?.packageTitle ?? "").trim();

      const result = await importItineraryFromPdfFile({
        buffer: req.file.buffer,
        destinationSlug,
        contextNotes,
        packageTitle,
      });

      if (result.error) {
        res.status(result.status ?? 500).json({ error: result.error });
        return;
      }

      res.json({
        template: result.template,
        catalogSuggestions: result.catalogSuggestions ?? null,
        meta: result.meta,
        extraction: result.extraction,
      });
    } catch (err) {
      console.error("admin itinerary import pdf error", err);
      const message = err instanceof Error ? err.message : "Could not import PDF.";
      res.status(500).json({ error: message });
    }
  },
);

router.put("/itineraries/:slug", async (req, res) => {
  try {
    const result = await saveItineraryForSlug(req.params.slug, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({
      slug: result.slug,
      days: result.days,
      segments: result.segments,
      route: result.route,
      tripIncludes: result.tripIncludes,
      tripExcludes: result.tripExcludes,
    });
  } catch (err) {
    console.error("admin itinerary save error", err);
    res.status(500).json({ error: "Could not save itinerary." });
  }
});

router.delete("/itineraries/:slug", async (req, res) => {
  try {
    const result = await deleteItinerarySlug(req.params.slug);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("admin itinerary delete error", err);
    res.status(500).json({ error: "Could not delete itinerary." });
  }
});

router.get("/page-seo", async (_req, res) => {
  try {
    res.json(getPageSeoAdmin());
  } catch (err) {
    console.error("admin page-seo load error", err);
    res.status(500).json({ error: "Could not load page SEO." });
  }
});

router.put("/page-seo", async (req, res) => {
  try {
    const result = await savePageSeo(req.body);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.seo);
  } catch (err) {
    console.error("admin page-seo save error", err);
    res.status(500).json({ error: "Could not save page SEO." });
  }
});

router.get("/faq", async (_req, res) => {
  try {
    res.json(getFaqDocument());
  } catch (err) {
    console.error("admin faq load error", err);
    res.status(500).json({ error: "Could not load FAQ." });
  }
});

router.put("/faq", async (req, res) => {
  try {
    const result = await saveFaq(req.body);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.faq);
  } catch (err) {
    console.error("admin faq save error", err);
    res.status(500).json({ error: "Could not save FAQ." });
  }
});

router.get("/itinerary-library", async (_req, res) => {
  try {
    const { getItineraryLibraryWithPropertyHotels } = await import("./propertyLibrarySync.js");
    res.json(getItineraryLibraryWithPropertyHotels());
  } catch (err) {
    console.error("itinerary library load error", err);
    res.json(getItineraryLibrary());
  }
});

router.put("/itinerary-library", async (req, res) => {
  try {
    const result = await saveItineraryLibrary(req.body);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.library);
  } catch (err) {
    console.error("admin itinerary library save error", err);
    res.status(500).json({ error: "Could not save itinerary library." });
  }
});

router.patch("/itinerary-library", async (req, res) => {
  try {
    const result = await patchItineraryLibrary(req.body);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.library);
  } catch (err) {
    console.error("admin itinerary library patch error", err);
    res.status(500).json({ error: "Could not update itinerary library." });
  }
});

router.post("/media/upload", uploadImageMemory.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "Image file is required (field name: image)." });
      return;
    }
    if (!isS3Configured()) {
      res.status(503).json({
        error: "Image storage is not configured. Set AWS_S3_BUCKET, AWS_REGION, and credentials on the API.",
      });
      return;
    }
    const segment = sanitizeSegment(req.body?.segment || "uploads");
    const key = await uploadMediaObject({
      segment,
      buffer: req.file.buffer,
      mimetype: req.file.mimetype,
      originalname: req.file.originalname,
    });
    const url = await resolveMediaUrl(key);
    res.json({ key, url });
  } catch (err) {
    console.error("admin media upload error", err);
    res.status(500).json({ error: err.message || "Upload failed." });
  }
});

router.get("/media/preview", async (req, res) => {
  try {
    const key = String(req.query.key ?? "").trim();
    if (!key.startsWith("ternigo-media/")) {
      res.status(400).json({ error: "Invalid media key." });
      return;
    }
    const url = await resolveMediaUrl(key);
    if (!url) {
      res.status(404).json({ error: "Could not resolve image." });
      return;
    }
    res.json({ url });
  } catch (err) {
    console.error("admin media preview error", err);
    res.status(500).json({ error: "Could not load preview." });
  }
});

export default router;

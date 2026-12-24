import { Router } from "express";
import {
  createUserSessionToken,
  isUserAuthConfigured,
  requireUser,
  validateLoginBody,
  validateSignupBody,
} from "./travelerAuth.js";
import { listTravelerTrips } from "./travelerTrips.js";
import {
  createTravelerPortalUpload,
  getTravelerPortalDeal,
  submitTravelerDailyCheckIn,
} from "./travelerPortal.js";
import { uploadPortalDocumentMemory } from "./upload.js";
import { getTravelerWalletSummary } from "./travelerWallet.js";
import {
  countUnreadTravelerNotifications,
  listTravelerNotifications,
  markAllTravelerNotificationsRead,
  markTravelerNotificationRead,
} from "./travelerNotifications.js";
import {
  authenticateTraveler,
  getTravelerPublicProfile,
  patchTravelerContactDetails,
  registerTraveler,
} from "./users.js";

const router = Router();

router.post("/signup", async (req, res) => {
  if (!isUserAuthConfigured()) {
    res.status(503).json({ error: "Traveler sign-up is not configured on the server." });
    return;
  }

  const parsed = validateSignupBody(req.body ?? {});
  if (parsed.error) {
    res.status(parsed.status ?? 400).json({
      error: parsed.error,
      ...(parsed.fieldErrors ? { fieldErrors: parsed.fieldErrors } : {}),
    });
    return;
  }

  try {
    const result = await registerTraveler(parsed);
    if (result.error) {
      res.status(result.status).json({
        error: result.error,
        ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
      });
      return;
    }
    const token = createUserSessionToken(result.user.id);
    res.status(result.status).json({ token, user: result.user });
  } catch (err) {
    console.error("auth signup error", err);
    res.status(500).json({ error: "Could not create account." });
  }
});

router.post("/login", async (req, res) => {
  if (!isUserAuthConfigured()) {
    res.status(503).json({ error: "Traveler sign-in is not configured on the server." });
    return;
  }

  const parsed = validateLoginBody(req.body ?? {});
  if (parsed.error) {
    res.status(parsed.status).json({ error: parsed.error });
    return;
  }

  try {
    const result = await authenticateTraveler(parsed);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    const token = createUserSessionToken(result.user.id);
    res.json({ token, user: result.user });
  } catch (err) {
    console.error("auth login error", err);
    res.status(500).json({ error: "Could not sign in." });
  }
});

router.get("/me", requireUser, async (req, res) => {
  try {
    const user = await getTravelerPublicProfile(req.userId);
    if (!user) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    res.json({ user });
  } catch (err) {
    console.error("auth me error", err);
    res.status(500).json({ error: "Could not load account." });
  }
});

router.patch("/portal/traveller-details", requireUser, async (req, res) => {
  try {
    const result = await patchTravelerContactDetails(req.userId, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ user: result.user });
  } catch (err) {
    console.error("auth portal traveller-details error", err);
    res.status(500).json({ error: "Could not save details." });
  }
});

router.get("/portal/deals/:dealId", requireUser, async (req, res) => {
  try {
    const result = await getTravelerPortalDeal(req.userId, req.params.dealId);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("auth portal deal error", err);
    res.status(500).json({ error: "Could not load trip portal." });
  }
});

router.post("/portal/deals/:dealId/daily-check-in", requireUser, async (req, res) => {
  try {
    const result = await submitTravelerDailyCheckIn(req.userId, req.params.dealId, req.body ?? {});
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("auth portal daily check-in error", err);
    res.status(500).json({ error: "Could not save check-in." });
  }
});

router.post(
  "/portal/deals/:dealId/documents/:documentType",
  requireUser,
  uploadPortalDocumentMemory.single("file"),
  async (req, res) => {
    try {
      const result = await createTravelerPortalUpload(
        req.userId,
        req.params.dealId,
        req.params.documentType,
        req.file,
      );
      if (result.error) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(result.status).json(result);
    } catch (err) {
      console.error("auth portal upload error", err);
      const message = err instanceof Error ? err.message : "Could not upload document.";
      res.status(400).json({ error: message });
    }
  },
);

router.get("/trips", requireUser, async (req, res) => {
  try {
    const result = await listTravelerTrips(req.userId);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ trips: result.trips, grouped: result.grouped });
  } catch (err) {
    console.error("auth trips error", err);
    res.status(500).json({ error: "Could not load your trips." });
  }
});

router.get("/wallet", requireUser, async (req, res) => {
  try {
    const result = await getTravelerWalletSummary(req.userId);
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
    console.error("auth wallet error", err);
    res.status(500).json({ error: "Could not load wallet." });
  }
});

router.get("/notifications", requireUser, async (req, res) => {
  try {
    const limit = Number(req.query.limit) || 50;
    const data = await listTravelerNotifications(req.userId, { limit });
    res.json(data);
  } catch (err) {
    console.error("auth notifications error", err);
    res.status(500).json({ error: "Could not load notifications." });
  }
});

router.get("/notifications/unread-count", requireUser, async (req, res) => {
  try {
    const count = await countUnreadTravelerNotifications(req.userId);
    res.json({ count });
  } catch (err) {
    console.error("auth notifications count error", err);
    res.status(500).json({ error: "Could not load notification count." });
  }
});

router.patch("/notifications/:id/read", requireUser, async (req, res) => {
  try {
    const result = await markTravelerNotificationRead(req.userId, req.params.id);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("auth notification read error", err);
    res.status(500).json({ error: "Could not update notification." });
  }
});

router.post("/notifications/read-all", requireUser, async (req, res) => {
  try {
    const result = await markAllTravelerNotificationsRead(req.userId);
    if (result.error) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("auth notifications read-all error", err);
    res.status(500).json({ error: "Could not mark notifications read." });
  }
});

export default router;

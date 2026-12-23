import { Router } from "express";
import { runSlaTick } from "./dealSla.js";
import { runOnHoldWakeUpTick } from "./dealWakeUp.js";
import { runOpsSlaTick } from "./opsSla.js";
import { runCrmAutomationsTick } from "./crm/crmAutomations.js";

const router = Router();

function verifyCronSecret(req) {
  const secret = String(
    process.env.CRM_CRON_SECRET ?? process.env.CRON_SECRET ?? "",
  ).trim();
  if (!secret) {
    return process.env.NODE_ENV !== "production";
  }
  const auth = String(req.headers.authorization ?? "");
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const header = String(req.headers["x-cron-secret"] ?? "").trim();
  return bearer === secret || header === secret;
}

async function handleSlaTick(req, res) {
  if (!verifyCronSecret(req)) {
    res.status(401).json({ error: "Unauthorized." });
    return;
  }
  try {
    const result = await runSlaTick();
    res.json(result);
  } catch (err) {
    console.error("sla-tick error", err);
    res.status(500).json({ error: "SLA tick failed." });
  }
}

router.get("/crm/sla-tick", handleSlaTick);
router.post("/crm/sla-tick", handleSlaTick);

async function handleOpsSlaTick(req, res) {
  if (!verifyCronSecret(req)) {
    res.status(401).json({ error: "Unauthorized." });
    return;
  }
  try {
    const result = await runOpsSlaTick();
    res.json(result);
  } catch (err) {
    console.error("ops-sla-tick error", err);
    res.status(500).json({ error: "Ops SLA tick failed." });
  }
}

router.get("/crm/ops-sla-tick", handleOpsSlaTick);
router.post("/crm/ops-sla-tick", handleOpsSlaTick);

async function handleOnHoldWakeUpTick(req, res) {
  if (!verifyCronSecret(req)) {
    res.status(401).json({ error: "Unauthorized." });
    return;
  }
  try {
    const result = await runOnHoldWakeUpTick();
    res.json(result);
  } catch (err) {
    console.error("on-hold-wake-up-tick error", err);
    res.status(500).json({ error: "ON_HOLD wake-up tick failed." });
  }
}

router.get("/crm/on-hold-wake-up-tick", handleOnHoldWakeUpTick);
router.post("/crm/on-hold-wake-up-tick", handleOnHoldWakeUpTick);

async function handleCrmAutomationTick(req, res) {
  if (!verifyCronSecret(req)) {
    res.status(401).json({ error: "Unauthorized." });
    return;
  }
  try {
    const forceB7 =
      String(req.query.forceB7 ?? "").trim() === "1" ||
      String(req.query.force ?? "").trim() === "b7";
    const result = await runCrmAutomationsTick(new Date(), { forceB7 });
    res.json(result);
  } catch (err) {
    console.error("crm-automation-tick error", err);
    res.status(500).json({ error: "CRM automation tick failed." });
  }
}

router.get("/crm/automation-tick", handleCrmAutomationTick);
router.post("/crm/automation-tick", handleCrmAutomationTick);

async function handleFlightStatusWebhook(req, res) {
  if (!verifyCronSecret(req)) {
    res.status(401).json({ error: "Unauthorized." });
    return;
  }
  try {
    const { ingestFlightStatusWebhook } = await import("./crm/crmFlightStatusWebhook.js");
    const result = await ingestFlightStatusWebhook(req.body ?? {});
    if (result.status) {
      res.status(result.status).json({ error: result.error ?? "Bad request." });
      return;
    }
    res.json(result);
  } catch (err) {
    console.error("flight-status-webhook error", err);
    res.status(500).json({ error: "Flight webhook ingest failed." });
  }
}

router.post("/crm/flight-status-webhook", handleFlightStatusWebhook);

export default router;

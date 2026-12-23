import { getSiteConfig } from "../siteConfig.js";

/** AU10 · integration channel status for admin dashboard. */
export async function getCrmIntegrationsStatus() {
  const whatsappUrl = String(process.env.CRM_WHATSAPP_API_URL ?? "").trim();
  const slackUrl = String(process.env.CRM_SLACK_WEBHOOK_URL ?? "").trim();
  const flightApiUrl = String(process.env.CRM_FLIGHT_STATUS_API_URL ?? "").trim();
  const flightWebhookEnabled =
    String(process.env.CRM_FLIGHT_WEBHOOK_ENABLED ?? "true").toLowerCase() !== "false";
  const cronSecret = String(
    process.env.CRM_CRON_SECRET ?? process.env.CRON_SECRET ?? "",
  ).trim();
  const webhookHealth = await getSiteConfig("crm_flight_webhook_health");
  const flightConfigured = Boolean(flightApiUrl) || Boolean(webhookHealth?.lastEventAt);

  return {
    channels: {
      whatsapp: {
        id: "whatsapp",
        label: "WhatsApp Business API",
        configured: Boolean(whatsappUrl),
        mode: whatsappUrl ? "webhook_proxy" : "timeline_only",
        envKeys: ["CRM_WHATSAPP_API_URL"],
      },
      email: {
        id: "email",
        label: "Email fallback",
        configured: true,
        mode: "activity_log",
        envKeys: [],
      },
      slack: {
        id: "slack",
        label: "Slack ops alerts",
        configured: Boolean(slackUrl),
        mode: slackUrl ? "webhook" : "disabled",
        envKeys: ["CRM_SLACK_WEBHOOK_URL"],
      },
      flight_status: {
        id: "flight_status",
        label: "Flight status",
        configured: flightConfigured,
        mode: flightApiUrl
          ? "api_poll"
          : flightWebhookEnabled
            ? "webhook_ingest"
            : "disabled",
        envKeys: ["CRM_FLIGHT_STATUS_API_URL", "CRM_FLIGHT_WEBHOOK_ENABLED"],
        detail: webhookHealth?.lastEventAt
          ? `Last webhook ${webhookHealth.lastEventAt}`
          : flightApiUrl
            ? "API URL set"
            : "POST /api/internal/crm/flight-status-webhook",
        usedBy: ["E9", "F4"],
      },
      portal_ocr: {
        id: "portal_ocr",
        label: "Passport OCR (portal)",
        configured:
          Boolean(String(process.env.CRM_PORTAL_OCR_URL ?? "").trim()) ||
          Boolean(String(process.env.OPENROUTER_API_KEY ?? "").trim()),
        mode: process.env.CRM_PORTAL_OCR_URL ? "webhook" : "openrouter_optional",
        envKeys: ["CRM_PORTAL_OCR_URL", "OPENROUTER_API_KEY", "CRM_PORTAL_OCR_ENABLED"],
        usedBy: ["E2", "L3 review"],
      },
    },
    cron: {
      automationTickPath: "/api/internal/crm/automation-tick",
      secretConfigured: Boolean(cronSecret) || process.env.NODE_ENV !== "production",
    },
    updatedAt: new Date().toISOString(),
  };
}
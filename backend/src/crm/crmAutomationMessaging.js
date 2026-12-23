import { getMessageTemplate, renderMessageTemplate } from "./crmMessageTemplates.js";
import { logCrmActivity } from "./crmActivities.js";

/**
 * Record automated outbound message (WhatsApp/email integration placeholder).
 * Always writes CRM activity; optional Slack for owner alerts.
 */
export async function deliverAutomatedMessage({
  traveller,
  templateCode,
  automationCode,
  variables = {},
  dryRun = false,
}) {
  const template = await getMessageTemplate(templateCode);
  if (!template) {
    return { ok: false, error: "template_not_found", templateCode };
  }

  const text = renderMessageTemplate(template.body, {
    name: traveller.name || "there",
    destination: traveller.destinationLabel || "your trip",
    ownerId: traveller.ownerId || "unassigned",
    shiftStart: variables.shiftStart ?? "09:00",
    ...variables,
  });

  if (dryRun) {
    return { ok: true, dryRun: true, channel: template.channel, text };
  }

  const channel = template.channel === "system" ? "system" : template.channel;

  await logCrmActivity({
    travellerId: traveller.id,
    channel,
    direction: "outbound",
    outcome: `automation_${automationCode}`,
    note: `[${templateCode}] ${text}`,
    authorId: "system",
    automated: true,
  });

  if (traveller.legacyDealId && channel !== "system") {
    try {
      const { logDealCommunication } = await import("../deals.js");
      await logDealCommunication(traveller.legacyDealId, {
        channel,
        direction: "outbound",
        note: `[${automationCode}] ${text}`,
        automated: true,
      });
    } catch {
      /* deal comms optional */
    }
  }

  const whatsappUrl = String(process.env.CRM_WHATSAPP_API_URL ?? "").trim();
  if (
    channel === "whatsapp" &&
    template.whatsappApproved &&
    whatsappUrl &&
    traveller.phoneE164
  ) {
    try {
      const timeoutMs = Number(process.env.CRM_WHATSAPP_FETCH_TIMEOUT_MS ?? 8000);
      await fetch(whatsappUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: traveller.phoneE164,
          text,
          templateCode,
          automationCode,
        }),
        signal: AbortSignal.timeout(Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 8000),
      });
    } catch (err) {
      console.error("CRM WhatsApp send failed", err);
      if (template.fallbackChannel === "email" && traveller.email) {
        await logCrmActivity({
          travellerId: traveller.id,
          channel: "email",
          direction: "outbound",
          outcome: `automation_${automationCode}_fallback`,
          note: `[email fallback] ${text}`,
          authorId: "system",
          automated: true,
        });
      }
    }
  }

  return { ok: true, channel, text, templateCode };
}
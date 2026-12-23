import { getSiteConfig, setSiteConfig } from "../siteConfig.js";

const SITE_KEY = "crm_sla_targets";

export const DEFAULT_CRM_SLA_TARGETS = [
  {
    id: "first_contact_lqe",
    event: "First contact on a new lead",
    appliesTo: "Lead Qualification Expert",
    targetMinutes: 30,
    warnMinutes: 20,
    escalateTo: "Team Lead",
  },
  {
    id: "qualification_decision",
    event: "Qualification decision",
    appliesTo: "Lead Qualification Expert",
    targetMinutes: 48 * 60,
    warnMinutes: 36 * 60,
    escalateTo: "Team Lead",
  },
  {
    id: "first_contact_te",
    event: "First contact after handoff",
    appliesTo: "Travel Expert",
    targetMinutes: 120,
    warnMinutes: 60,
    escalateTo: "Team Lead",
  },
  {
    id: "quote_sent",
    event: "Quote sent after qualifying",
    appliesTo: "Travel Expert",
    targetMinutes: 24 * 60,
    warnMinutes: 18 * 60,
    escalateTo: "Team Lead",
  },
  {
    id: "change_request_reply",
    event: "Reply to a change request",
    appliesTo: "Travel Expert",
    targetMinutes: 12 * 60,
    warnMinutes: 8 * 60,
    escalateTo: "Team Lead",
  },
  {
    id: "quote_approval",
    event: "Discount / margin approval",
    appliesTo: "Team Lead",
    targetMinutes: 240,
    warnMinutes: 120,
    escalateTo: "Admin",
  },
  {
    id: "follow_up_overdue",
    event: "Overdue follow-up",
    appliesTo: "Lead owner",
    targetMinutes: 0,
    warnMinutes: 0,
    escalateTo: "Team Lead after 24 h",
  },
];

export const DEFAULT_CRM_SLA_ESCALATION = {
  autoReassignAfterTwoBreaches: true,
  businessHoursNote:
    "Timers use business hours (see Hours & holidays). Overnight intake starts at next open.",
};

function mergeSla(raw) {
  if (!raw || typeof raw !== "object") {
    return { targets: [...DEFAULT_CRM_SLA_TARGETS], escalation: { ...DEFAULT_CRM_SLA_ESCALATION } };
  }
  const targets = Array.isArray(raw.targets) ? raw.targets : [...DEFAULT_CRM_SLA_TARGETS];
  return {
    targets,
    escalation: { ...DEFAULT_CRM_SLA_ESCALATION, ...(raw.escalation ?? {}) },
  };
}

export async function getCrmSlaConfig() {
  const stored = await getSiteConfig(SITE_KEY);
  return mergeSla(stored);
}

export async function setCrmSlaConfig(body) {
  const current = mergeSla(await getSiteConfig(SITE_KEY));
  const next = mergeSla({
    targets: body.targets ?? current.targets,
    escalation: { ...current.escalation, ...(body.escalation ?? {}) },
  });
  await setSiteConfig(SITE_KEY, next);
  return next;
}
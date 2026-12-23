import { getPool } from "../db.js";
import { publicQuoteUrl } from "../quoteLinkUtils.js";
import { createCrmTask } from "./crmTasks.js";
import { logCrmActivity } from "./crmActivities.js";
import { getTravellerByLegacyDealId } from "./travellers.js";
import { deliverAutomatedMessage } from "./crmAutomationMessaging.js";

const MS_HOUR = 60 * 60 * 1000;
const C1_QUOTE_DUE_HOURS = Number(process.env.CRM_C1_QUOTE_DUE_HOURS) || 24;
const C2_QUOTE_ESCALATE_HOURS = Number(process.env.CRM_C2_QUOTE_ESCALATE_HOURS) || 36;
const C3_NO_RESPONSE_HOURS = Number(process.env.CRM_C3_NO_RESPONSE_HOURS) || 72;
const C5_EXPIRY_WARN_HOURS = Number(process.env.CRM_C5_EXPIRY_WARN_HOURS) || 48;
const C6_NOT_VIEWED_HOURS = Number(process.env.CRM_C6_NOT_VIEWED_HOURS) || 48;

async function hasOpenTaskWithPrefix(travellerId, prefix) {
  const pool = getPool();
  if (!pool || !travellerId) return false;
  const result = await pool.query(
    `SELECT id FROM crm_tasks
     WHERE traveller_id = $1 AND status IN ('open','in_progress')
       AND title LIKE $2 LIMIT 1`,
    [travellerId, `${prefix}%`],
  );
  return result.rows.length > 0;
}

async function hasQuoteAutomationNote(travellerId, authorId, proposalId) {
  const pool = getPool();
  if (!pool || !travellerId || !proposalId) return false;
  const result = await pool.query(
    `SELECT id FROM crm_activities
     WHERE traveller_id = $1 AND author_id = $2
       AND note LIKE $3
     LIMIT 1`,
    [travellerId, authorId, `%${proposalId}%`],
  );
  return result.rows.length > 0;
}

/**
 * C1 — Open sales deal with no sent quote for 24h+ → remind assignee to send.
 */
export async function runC1QuoteDueReminder(now = new Date()) {
  const pool = getPool();
  if (!pool) {
    return { ok: true, skipped: true, reason: "no_database", reminded: 0 };
  }

  const cutoff = new Date(now.getTime() - C1_QUOTE_DUE_HOURS * MS_HOUR);
  const result = await pool.query(
    `SELECT d.id, d.assigned_to, d.deal_number, d.status, d.destination_label,
            COALESCE(d.updated_at, d.created_at) AS anchor_at
     FROM deals d
     WHERE d.status IN ('DISCOVERY_PENDING', 'QUOTE_IN_PROGRESS')
       AND NOT EXISTS (
         SELECT 1 FROM deal_proposals p
         WHERE p.deal_id = d.id AND p.status IN ('SENT', 'ACCEPTED')
       )
       AND COALESCE(d.updated_at, d.created_at) < $1`,
    [cutoff.toISOString()],
  );

  let reminded = 0;
  for (const row of result.rows) {
    const dealId = row.id;
    const traveller = await getTravellerByLegacyDealId(dealId);
    const travellerId = traveller?.id ?? null;
    if (travellerId && (await hasOpenTaskWithPrefix(travellerId, "C1:"))) continue;

    const ownerId = String(row.assigned_to ?? traveller?.ownerId ?? "").trim();
    const label = row.destination_label || row.deal_number || dealId.slice(0, 8);
    const title = `C1: Send quote — ${label}`;
    const description = `No quote sent in ${C1_QUOTE_DUE_HOURS}h+ (deal ${row.deal_number ?? dealId.slice(0, 8)}, ${row.status}). Build or send from CRM Quotes.`;

    await createCrmTask(
      {
        taskType: "Follow-up",
        title,
        description,
        ownerId,
        travellerId,
        priority: "normal",
        channel: "system",
        dueAt: now.toISOString(),
      },
      "system",
    );

    if (travellerId) {
      await logCrmActivity({
        travellerId,
        channel: "system",
        direction: "internal",
        outcome: "automation",
        note: title,
        authorId: "automation:C1",
        automated: true,
      });
    }
    reminded += 1;
  }

  return {
    ok: true,
    reminded,
    quoteDueHours: C1_QUOTE_DUE_HOURS,
    ranAt: now.toISOString(),
  };
}

/**
 * C2 — Same as C1 but 36h+ → escalate to team lead.
 */
export async function runC2QuoteDueEscalation(now = new Date()) {
  const pool = getPool();
  if (!pool) {
    return { ok: true, skipped: true, reason: "no_database", escalated: 0 };
  }

  const { getDefaultTeamLeadId } = await import("../crmAgents.js");
  const teamLeadId = getDefaultTeamLeadId();
  if (!teamLeadId) {
    return { ok: true, skipped: true, reason: "no_team_lead", escalated: 0 };
  }

  const cutoff = new Date(now.getTime() - C2_QUOTE_ESCALATE_HOURS * MS_HOUR);
  const result = await pool.query(
    `SELECT d.id, d.deal_number, d.status, d.destination_label
     FROM deals d
     WHERE d.status IN ('DISCOVERY_PENDING', 'QUOTE_IN_PROGRESS')
       AND NOT EXISTS (
         SELECT 1 FROM deal_proposals p
         WHERE p.deal_id = d.id AND p.status IN ('SENT', 'ACCEPTED')
       )
       AND COALESCE(d.updated_at, d.created_at) < $1`,
    [cutoff.toISOString()],
  );

  let escalated = 0;
  for (const row of result.rows) {
    const dealId = row.id;
    const traveller = await getTravellerByLegacyDealId(dealId);
    const travellerId = traveller?.id ?? null;
    if (travellerId && (await hasOpenTaskWithPrefix(travellerId, "C2:"))) continue;

    const label = row.destination_label || row.deal_number || dealId.slice(0, 8);
    const title = `C2: Escalate — no quote sent (${C2_QUOTE_ESCALATE_HOURS}h)`;
    const description = `${label} · deal ${row.deal_number ?? dealId.slice(0, 8)} still has no sent quote after ${C2_QUOTE_ESCALATE_HOURS}h (${row.status}).`;

    await createCrmTask(
      {
        taskType: "Review",
        title,
        description,
        ownerId: teamLeadId,
        travellerId,
        priority: "high",
        channel: "system",
        dueAt: now.toISOString(),
      },
      "system",
    );

    if (travellerId) {
      await logCrmActivity({
        travellerId,
        channel: "system",
        direction: "internal",
        outcome: "automation",
        note: `${title} · ${dealId}`,
        authorId: "automation:C2",
        automated: true,
      });
    }
    escalated += 1;
  }

  return {
    ok: true,
    escalated,
    escalateHours: C2_QUOTE_ESCALATE_HOURS,
    ranAt: now.toISOString(),
  };
}

/**
 * C3 — Sent quote with no traveller response (no view activity) after 72h → owner follow-up.
 */
export async function runC3SentQuoteNoResponse(now = new Date()) {
  const pool = getPool();
  if (!pool) {
    return { ok: true, skipped: true, reason: "no_database", nudged: 0 };
  }

  const cutoff = new Date(now.getTime() - C3_NO_RESPONSE_HOURS * MS_HOUR);
  const result = await pool.query(
    `SELECT p.id AS proposal_id, p.deal_id, p.quote_number, p.version, p.sent_at,
            p.view_count, p.change_request_at, d.assigned_to, d.destination_label, d.deal_number
     FROM deal_proposals p
     JOIN deals d ON d.id = p.deal_id
     WHERE p.status = 'SENT'
       AND p.sent_at IS NOT NULL
       AND p.sent_at < $1
       AND p.change_request_at IS NULL
       AND COALESCE(p.view_count, 0) < 1
       AND d.status IN ('PROPOSAL_SENT', 'QUOTE_IN_PROGRESS', 'DISCOVERY_PENDING')`,
    [cutoff.toISOString()],
  );

  let nudged = 0;
  for (const row of result.rows) {
    const traveller = await getTravellerByLegacyDealId(row.deal_id);
    const travellerId = traveller?.id ?? null;
    if (travellerId && (await hasOpenTaskWithPrefix(travellerId, "C3:"))) continue;

    const ownerId = String(row.assigned_to ?? traveller?.ownerId ?? "").trim();
    const label = row.quote_number ?? `v${row.version}`;
    const title = `C3: Quote not opened — ${label}`;
    const description = `Sent ${C3_NO_RESPONSE_HOURS}h+ ago with no Q3 views. ${row.destination_label || row.deal_number || ""} — call or resend link.`;

    await createCrmTask(
      {
        taskType: "Follow-up",
        title,
        description: `${description} Proposal ${row.proposal_id}.`,
        ownerId,
        travellerId,
        priority: "normal",
        channel: "system",
        dueAt: now.toISOString(),
      },
      "system",
    );

    if (travellerId) {
      await logCrmActivity({
        travellerId,
        channel: "system",
        direction: "internal",
        outcome: "automation",
        note: `${title} · ${row.proposal_id}`,
        authorId: "automation:C3",
        automated: true,
      });
    }
    nudged += 1;
  }

  return {
    ok: true,
    nudged,
    noResponseHours: C3_NO_RESPONSE_HOURS,
    ranAt: now.toISOString(),
  };
}

/**
 * C4 — Quote needs Q6 approval → team lead review task (complements approvals queue).
 */
export async function runC4QuoteApprovalRouting(now = new Date(), ctx = {}) {
  const dealId = String(ctx.dealId ?? "");
  const proposalId = String(ctx.proposalId ?? "");
  const traveller = ctx.traveller;
  if (!proposalId) return { ok: true, skipped: true, reason: "no_proposal" };

  const { getDefaultTeamLeadId } = await import("../crmAgents.js");
  const teamLeadId = getDefaultTeamLeadId();
  if (!teamLeadId) return { ok: true, skipped: true, reason: "no_team_lead" };

  const travellerId = traveller?.id ?? null;
  if (travellerId && (await hasOpenTaskWithPrefix(travellerId, "C4:"))) {
    const pool = getPool();
    if (pool) {
      const dup = await pool.query(
        `SELECT id FROM crm_tasks
         WHERE traveller_id = $1 AND status IN ('open','in_progress')
           AND description LIKE $2 LIMIT 1`,
        [travellerId, `%${proposalId}%`],
      );
      if (dup.rows.length) {
        return { ok: true, skipped: true, reason: "task_exists" };
      }
    }
  }

  if (ctx.dryRun) {
    return { ok: true, dryRun: true, wouldCreateTask: true };
  }

  const title = "C4: Quote margin / discount approval";
  const description = `Proposal ${proposalId.slice(0, 8)}… needs team lead sign-off before send.${
    dealId ? ` Deal ${dealId.slice(0, 8)}…` : ""
  }`;

  const task = await createCrmTask(
    {
      taskType: "Review",
      title,
      description,
      ownerId: teamLeadId,
      travellerId,
      priority: "high",
      channel: "system",
      dueAt: new Date(now.getTime() + 4 * MS_HOUR).toISOString(),
    },
    "system",
  );

  if (travellerId) {
    await logCrmActivity({
      travellerId,
      channel: "system",
      direction: "internal",
      outcome: "automation",
      note: title,
      authorId: "automation:C4",
      automated: true,
    });
  }

  return { ok: true, taskId: task?.id ?? null, teamLeadId, ranAt: now.toISOString() };
}

/**
 * C7 — Traveller viewed the same sent quote 3+ times in a short window → urgent call task.
 * Invoked as an event automation from quotePublic (not cron).
 */
export async function runC7HotQuoteAlert(now = new Date(), ctx = {}) {
  const traveller = ctx.traveller;
  const viewCount = Number(ctx.viewCount) || 0;
  const dealId = String(ctx.dealId ?? "");
  const proposalLabel = String(ctx.proposalLabel ?? "quote");

  if (!traveller?.id) {
    return { ok: true, skipped: true, reason: "no_traveller" };
  }
  if (viewCount < 3) {
    return { ok: true, skipped: true, reason: "below_view_threshold", viewCount };
  }
  if (ctx.dryRun) {
    return { ok: true, dryRun: true, wouldCreateTask: true, viewCount };
  }

  const ownerId = String(traveller.ownerId ?? traveller.assignedTo ?? "").trim();
  const title = `C7: Hot quote — ${proposalLabel} viewed ${viewCount}×`;
  const description = dealId
    ? `Traveller opened the sent quote repeatedly. Deal ${dealId.slice(0, 8)}… — call while interest is high.`
    : "Traveller opened the sent quote repeatedly — call while interest is high.";

  const task = await createCrmTask(
    {
      taskType: "Follow-up",
      title,
      description,
      ownerId,
      travellerId: traveller.id,
      priority: "high",
      channel: "system",
      dueAt: new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString(),
    },
    "system",
  );

  await logCrmActivity({
    travellerId: traveller.id,
    channel: "system",
    direction: "internal",
    outcome: "automation",
    note: title,
    authorId: "automation:C7",
    automated: true,
  });

  return { ok: true, taskId: task?.id ?? null, viewCount, ranAt: now.toISOString() };
}

/**
 * C5 — Sent quote expiring within 48h → owner task to renew or chase acceptance.
 */
export async function runC5QuoteExpiringSoon(now = new Date()) {
  const pool = getPool();
  if (!pool) {
    return { ok: true, skipped: true, reason: "no_database", warned: 0 };
  }

  const warnBy = new Date(now.getTime() + C5_EXPIRY_WARN_HOURS * MS_HOUR);
  const result = await pool.query(
    `SELECT p.id AS proposal_id, p.deal_id, p.quote_number, p.version, p.expires_at,
            d.assigned_to, d.destination_label, d.deal_number
     FROM deal_proposals p
     JOIN deals d ON d.id = p.deal_id
     WHERE p.status = 'SENT'
       AND p.expires_at IS NOT NULL
       AND p.expires_at > $1
       AND p.expires_at <= $2`,
    [now.toISOString(), warnBy.toISOString()],
  );

  let warned = 0;
  for (const row of result.rows) {
    const traveller = await getTravellerByLegacyDealId(row.deal_id);
    const travellerId = traveller?.id ?? null;
    if (
      travellerId &&
      (await hasQuoteAutomationNote(travellerId, "automation:C5", row.proposal_id))
    ) {
      continue;
    }
    if (travellerId && (await hasOpenTaskWithPrefix(travellerId, "C5:"))) continue;

    const ownerId = String(row.assigned_to ?? traveller?.ownerId ?? "").trim();
    const label = row.quote_number ?? `v${row.version}`;
    const title = `C5: Quote expiring soon — ${label}`;
    const description = `Expires ${row.expires_at}. Chase acceptance or send a fresh version. Proposal ${row.proposal_id}.`;

    await createCrmTask(
      {
        taskType: "Follow-up",
        title,
        description,
        ownerId,
        travellerId,
        priority: "high",
        channel: "system",
        dueAt: now.toISOString(),
      },
      "system",
    );

    if (travellerId) {
      await logCrmActivity({
        travellerId,
        channel: "system",
        direction: "internal",
        outcome: "automation",
        note: `${title} · ${row.proposal_id}`,
        authorId: "automation:C5",
        automated: true,
      });
    }
    warned += 1;
  }

  return {
    ok: true,
    warned,
    expiryWarnHours: C5_EXPIRY_WARN_HOURS,
    ranAt: now.toISOString(),
  };
}

/**
 * C6 — Sent quote not viewed after 48h → traveller reminder (WhatsApp template when configured).
 */
export async function runC6QuoteNotViewedNudge(now = new Date()) {
  const pool = getPool();
  if (!pool) {
    return { ok: true, skipped: true, reason: "no_database", sent: 0 };
  }

  const cutoff = new Date(now.getTime() - C6_NOT_VIEWED_HOURS * MS_HOUR);
  const result = await pool.query(
    `SELECT p.id AS proposal_id, p.deal_id, p.quote_number, p.version, p.public_token,
            p.sent_at, p.view_count, d.contact_name, d.destination_label
     FROM deal_proposals p
     JOIN deals d ON d.id = p.deal_id
     WHERE p.status = 'SENT'
       AND p.sent_at IS NOT NULL
       AND p.sent_at < $1
       AND COALESCE(p.view_count, 0) < 1
       AND p.public_token IS NOT NULL`,
    [cutoff.toISOString()],
  );

  let sent = 0;
  for (const row of result.rows) {
    const traveller = await getTravellerByLegacyDealId(row.deal_id);
    if (!traveller?.id) continue;
    if (await hasQuoteAutomationNote(traveller.id, "automation:C6", row.proposal_id)) continue;

    const quoteLink = publicQuoteUrl(row.public_token);
    const label = row.quote_number ?? `v${row.version}`;
    const delivery = await deliverAutomatedMessage({
      traveller,
      templateCode: "C6_QUOTE_NUDGE",
      automationCode: "C6",
      variables: {
        destination: row.destination_label || traveller.destinationLabel || "your trip",
        quoteLink,
        quoteNumber: label,
      },
      dryRun: false,
    });

    if (!delivery.ok && delivery.error !== "template_not_found") continue;

    await logCrmActivity({
      travellerId: traveller.id,
      channel: delivery.channel ?? "system",
      direction: "outbound",
      outcome: "automation",
      note: `C6: Quote not viewed nudge · ${label} · ${row.proposal_id}`,
      authorId: "automation:C6",
      automated: true,
    });
    sent += 1;
  }

  return {
    ok: true,
    sent,
    notViewedHours: C6_NOT_VIEWED_HOURS,
    ranAt: now.toISOString(),
  };
}

/**
 * C8 — Quote link expired while still SENT → owner task to issue a new version.
 */
export async function runC8QuoteExpired(now = new Date()) {
  const pool = getPool();
  if (!pool) {
    return { ok: true, skipped: true, reason: "no_database", flagged: 0 };
  }

  const result = await pool.query(
    `SELECT p.id AS proposal_id, p.deal_id, p.quote_number, p.version, p.expires_at,
            d.assigned_to, d.destination_label, d.deal_number
     FROM deal_proposals p
     JOIN deals d ON d.id = p.deal_id
     WHERE p.status = 'SENT'
       AND p.expires_at IS NOT NULL
       AND p.expires_at < $1`,
    [now.toISOString()],
  );

  let flagged = 0;
  for (const row of result.rows) {
    const traveller = await getTravellerByLegacyDealId(row.deal_id);
    const travellerId = traveller?.id ?? null;
    if (
      travellerId &&
      (await hasQuoteAutomationNote(travellerId, "automation:C8", row.proposal_id))
    ) {
      continue;
    }

    const ownerId = String(row.assigned_to ?? traveller?.ownerId ?? "").trim();
    const label = row.quote_number ?? `v${row.version}`;
    const title = `C8: Quote expired — ${label}`;
    const description = `Public link expired ${row.expires_at}. Send a revised quote or extend. Proposal ${row.proposal_id}.`;

    await createCrmTask(
      {
        taskType: "Follow-up",
        title,
        description,
        ownerId,
        travellerId,
        priority: "high",
        channel: "system",
        dueAt: now.toISOString(),
      },
      "system",
    );

    if (travellerId) {
      await logCrmActivity({
        travellerId,
        channel: "system",
        direction: "internal",
        outcome: "automation",
        note: `${title} · ${row.proposal_id}`,
        authorId: "automation:C8",
        automated: true,
      });
    }
    flagged += 1;
  }

  return { ok: true, flagged, ranAt: now.toISOString() };
}

/**
 * C9 — Traveller accepted quote → payment collection task for owner.
 */
export async function runC9QuoteAcceptedFollowUp(now = new Date(), ctx = {}) {
  const traveller = ctx.traveller;
  const dealId = String(ctx.dealId ?? "");
  const proposalId = String(ctx.proposalId ?? "");
  const proposalLabel = String(ctx.proposalLabel ?? "quote");

  if (!traveller?.id) {
    return { ok: true, skipped: true, reason: "no_traveller" };
  }
  if (ctx.dryRun) {
    return { ok: true, dryRun: true, wouldCreateTask: true };
  }

  if (await hasOpenTaskWithPrefix(traveller.id, "C9:")) {
    const pool = getPool();
    if (pool && proposalId) {
      const dup = await pool.query(
        `SELECT id FROM crm_tasks
         WHERE traveller_id = $1 AND status IN ('open','in_progress')
           AND description LIKE $2 LIMIT 1`,
        [traveller.id, `%${proposalId}%`],
      );
      if (dup.rows.length) {
        return { ok: true, skipped: true, reason: "task_exists" };
      }
    }
  }

  const ownerId = String(traveller.ownerId ?? traveller.assignedTo ?? "").trim();
  const title = `C9: Collect payment — ${proposalLabel}`;
  const description = dealId
    ? `Traveller accepted ${proposalLabel}. Deal ${dealId.slice(0, 8)}… — send payment link and confirm deposit.`
    : `Traveller accepted ${proposalLabel} — send payment link and confirm deposit.`;

  const task = await createCrmTask(
    {
      taskType: "Follow-up",
      title,
      description: proposalId ? `${description} Proposal ${proposalId}.` : description,
      ownerId,
      travellerId: traveller.id,
      priority: "high",
      channel: "system",
      dueAt: new Date(now.getTime() + 4 * MS_HOUR).toISOString(),
    },
    "system",
  );

  await logCrmActivity({
    travellerId: traveller.id,
    channel: "system",
    direction: "internal",
    outcome: "automation",
    note: `${title}${proposalId ? ` · ${proposalId}` : ""}`,
    authorId: "automation:C9",
    automated: true,
  });

  return { ok: true, taskId: task?.id ?? null, ranAt: now.toISOString() };
}

/**
 * C10 — Traveller change request on sent quote → high-priority revise task (12h SLA).
 */
export async function runC10ChangeRequestSla(now = new Date(), ctx = {}) {
  const traveller = ctx.traveller;
  const proposalId = String(ctx.proposalId ?? "");
  const proposalLabel = String(ctx.proposalLabel ?? "quote");
  const notePreview = String(ctx.changeRequestNote ?? "").slice(0, 240);

  if (!traveller?.id) {
    return { ok: true, skipped: true, reason: "no_traveller" };
  }
  if (ctx.dryRun) {
    return { ok: true, dryRun: true, wouldCreateTask: true };
  }

  if (traveller.id && (await hasOpenTaskWithPrefix(traveller.id, "C10:"))) {
    const pool = getPool();
    if (pool && proposalId) {
      const dup = await pool.query(
        `SELECT id FROM crm_tasks
         WHERE traveller_id = $1 AND status IN ('open','in_progress')
           AND title LIKE 'C10:%' AND description LIKE $2 LIMIT 1`,
        [traveller.id, `%${proposalId}%`],
      );
      if (dup.rows.length) {
        return { ok: true, skipped: true, reason: "task_exists" };
      }
    }
  }

  const ownerId = String(traveller.ownerId ?? traveller.assignedTo ?? "").trim();
  const title = `C10: Revise quote — ${proposalLabel}`;
  const description = `Traveller change request (12h SLA): ${notePreview || "See Q3 feedback."}${
    proposalId ? ` Proposal ${proposalId}.` : ""
  }`;

  const task = await createCrmTask(
    {
      taskType: "Follow-up",
      title,
      description,
      ownerId,
      travellerId: traveller.id,
      priority: "high",
      channel: "system",
      dueAt: new Date(now.getTime() + 12 * MS_HOUR).toISOString(),
    },
    "system",
  );

  await logCrmActivity({
    travellerId: traveller.id,
    channel: "system",
    direction: "internal",
    outcome: "automation",
    note: `${title}${proposalId ? ` · ${proposalId}` : ""}`,
    authorId: "automation:C10",
    automated: true,
  });

  return { ok: true, taskId: task?.id ?? null, ranAt: now.toISOString() };
}
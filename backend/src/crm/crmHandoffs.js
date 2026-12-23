import { getPool } from "../db.js";
import { pickAssigneeForNewDeal } from "../crmAutoAssign.js";
import { writeCrmAudit } from "./crmAudit.js";
import { logCrmActivity } from "./crmActivities.js";
import { qualificationProgressForTraveller } from "./crmLeadQualification.js";
import { getLeadScoreWeights } from "./crmLeadScoreConfig.js";
import { stageForStatus, getCrmPipelineConfig } from "./crmPipelineConfig.js";
import { getTravellerById, patchTraveller } from "./travellers.js";

const B6_HOURS = Number(process.env.CRM_B6_HANDOFF_HOURS) || 2;

async function listTravelExpertCandidates(traveller) {
  const pool = getPool();
  if (!pool) return [];
  const result = await pool.query(
    `SELECT username, display_name FROM admin_users
     WHERE is_active = true AND crm_role IN ('travel_expert', 'team_lead')`,
  );
  return result.rows.map((r) => ({
    id: String(r.username),
    name: String(r.display_name || r.username),
  }));
}

export async function suggestHandoffTargets(travellerId) {
  const traveller = await getTravellerById(travellerId);
  if (!traveller) return { error: "Traveller not found.", status: 404 };

  const pick = await pickAssigneeForNewDeal({
    source: "lqe_handoff",
    destinationLabel: traveller.destinationLabel,
    leadTier: traveller.score != null && traveller.score >= 80 ? "HOT_VIP" : "WARM",
  });

  const experts = await listTravelExpertCandidates(traveller);
  const suggestedId = pick.agentId || experts[0]?.id || "";
  const suggested =
    experts.find((e) => e.id === suggestedId) ??
    (suggestedId ? { id: suggestedId, name: suggestedId } : null);

  return {
    traveller,
    suggested,
    suggestionReason: pick.reason,
    candidates: experts,
    qualification: await qualificationSummary(traveller),
  };
}

async function qualificationSummary(traveller) {
  const weights = await getLeadScoreWeights();
  return qualificationProgressForTraveller(traveller, {
    qualifyThreshold: weights.qualifyThreshold ?? 50,
  });
}

export async function initiateTravellerHandoff(travellerId, body, actor) {
  const actorId = actor?.username ?? "";
  const traveller = await getTravellerById(travellerId);
  if (!traveller) return { error: "Traveller not found.", status: 404 };

  const weights = await getLeadScoreWeights();
  const progress = qualificationProgressForTraveller(traveller, {
    qualifyThreshold: weights.qualifyThreshold ?? 50,
  });
  const manualReason = String(body.manualQualifyReason ?? "").trim();
  if (!progress.readyToHandoff && !manualReason) {
    return {
      error: progress.fieldsComplete
        ? "Score is below threshold. Add a manual qualify reason or complete more fields."
        : `Complete required fields (${progress.complete}/${progress.total}). Missing: ${progress.missing.join(", ")}`,
      status: 400,
      qualification: progress,
    };
  }

  let toOwnerId = String(body.toOwnerId ?? "").trim();
  let handoffPick = null;
  if (!toOwnerId) {
    handoffPick = await pickAssigneeForNewDeal({
      source: "lqe_handoff",
      destinationLabel: traveller.destinationLabel,
    });
    toOwnerId = handoffPick.agentId;
  }
  if (!toOwnerId) {
    return { error: "No Travel Expert available to assign.", status: 400 };
  }

  const pipeline = await getCrmPipelineConfig();
  const status = "Discovery";
  const stage = stageForStatus(pipeline, status);
  const note = String(body.handoffNote ?? body.note ?? "").trim();
  const assignmentReason = manualReason
    ? `manual_qualify: ${manualReason}`
    : String(body.assignmentReason ?? "lqe_handoff");

  const now = new Date().toISOString();
  const patched = await patchTraveller(
    travellerId,
    {
      stage,
      status,
      handoffStatus: "pending_accept",
      handoffToId: toOwnerId,
      handoffNote: note,
      handoffSentAt: now,
      assignmentReason,
      nextFollowUpAt: body.nextFollowUpAt ?? null,
      version: body.version ?? traveller.version,
    },
    actorId,
  );
  if (patched.error) return patched;

  await logCrmActivity({
    travellerId,
    channel: "system",
    outcome: "handoff_initiated",
    note: `Handoff to ${toOwnerId}. ${note}`.trim(),
    authorId: actorId,
    statusBefore: { stage: traveller.stage, status: traveller.status },
    statusAfter: { stage, status },
  });

  await writeCrmAudit({
    actorId,
    action: "handoff_initiate",
    entityType: "traveller",
    entityId: travellerId,
    after: { toOwnerId, manualReason, assignmentReason },
  });

  if (handoffPick) {
    try {
      const { recordCrmAssignEvent } = await import("./crmAssignAudit.js");
      await recordCrmAssignEvent({
        travellerId,
        dealId: traveller.legacyDealId ?? null,
        agentId: toOwnerId,
        reason: handoffPick.reason || "lqe_handoff",
        metadata: { ...(handoffPick.metadata ?? {}), source: "lqe_handoff" },
        source: "lqe_handoff",
        destinationLabel: traveller.destinationLabel,
        leadTier: traveller.score != null && traveller.score >= 80 ? "HOT_VIP" : "WARM",
        score: traveller.score,
      });
    } catch (err) {
      console.error("CRM handoff assign audit failed", travellerId, err);
    }
  }

  return { traveller: patched.traveller, toOwnerId, qualification: progress };
}

export async function acceptTravellerHandoff(travellerId, actor) {
  const actorId = actor?.username ?? "";
  const traveller = await getTravellerById(travellerId);
  if (!traveller) return { error: "Traveller not found.", status: 404 };
  if (traveller.handoffStatus !== "pending_accept") {
    return { error: "No pending handoff for this lead.", status: 400 };
  }
  const assignee =
    traveller.handoffToId && traveller.handoffToId.toLowerCase() === actorId.toLowerCase()
      ? traveller.handoffToId
      : actorId;
  if (traveller.handoffToId && traveller.handoffToId.toLowerCase() !== actorId.toLowerCase()) {
    return { error: "This handoff is assigned to another expert.", status: 403 };
  }

  const now = new Date().toISOString();
  const patched = await patchTraveller(
    travellerId,
    {
      ownerId: assignee,
      handoffStatus: "accepted",
      handoffAcceptedAt: now,
      version: traveller.version,
    },
    actorId,
  );
  if (patched.error) return patched;

  await logCrmActivity({
    travellerId,
    channel: "system",
    outcome: "handoff_accepted",
    note: `Accepted by ${assignee}.`,
    authorId: actorId,
  });

  const { awardXp } = await import("./crmGamification.js");
  await awardXp(assignee, "handoff_accepted", travellerId).catch(() => {});

  return { traveller: patched.traveller };
}

export async function rejectTravellerHandoff(travellerId, body, actor) {
  const actorId = actor?.username ?? "";
  const traveller = await getTravellerById(travellerId);
  if (!traveller) return { error: "Traveller not found.", status: 404 };
  if (traveller.handoffStatus !== "pending_accept") {
    return { error: "No pending handoff for this lead.", status: 400 };
  }

  const note = String(body.note ?? "").trim();
  const rating = body.rating != null ? Number(body.rating) : null;
  const patched = await patchTraveller(
    travellerId,
    {
      handoffStatus: "sent_back",
      handoffRating: rating,
      stage: "PRE_QUALIFIED",
      status: "Attempting contact",
      ownerId: traveller.ownerId || actorId,
      version: traveller.version,
    },
    actorId,
  );
  if (patched.error) return patched;

  await logCrmActivity({
    travellerId,
    channel: "system",
    outcome: "handoff_rejected",
    note: [note, rating != null ? `Rating: ${rating}/5` : ""].filter(Boolean).join(" — "),
    authorId: actorId,
  });

  return { traveller: patched.traveller };
}

/**
 * B6 — pending handoff not accepted within 2h → reassign to next Travel Expert.
 */
export async function runHandoffB6(now = new Date()) {
  const pool = getPool();
  if (!pool) {
    return { ok: true, skipped: true, reason: "no_database", reassigned: 0 };
  }

  const cutoff = new Date(now.getTime() - B6_HOURS * 60 * 60 * 1000);
  const result = await pool.query(
    `SELECT * FROM travellers
     WHERE handoff_status = 'pending_accept'
       AND handoff_sent_at IS NOT NULL
       AND handoff_sent_at < $1`,
    [cutoff.toISOString()],
  );

  let reassigned = 0;
  for (const row of result.rows) {
    const traveller = await getTravellerById(row.id);
    if (!traveller) continue;
    const pick = await pickAssigneeForNewDeal({
      source: "b6_reassign",
      destinationLabel: traveller.destinationLabel,
    });
    const nextId = pick.agentId;
    if (!nextId || nextId === traveller.handoffToId) continue;

    await patchTraveller(
      traveller.id,
      {
        handoffToId: nextId,
        handoffSentAt: now.toISOString(),
        assignmentReason: "b6_timeout_reassign",
        version: traveller.version,
      },
      "system",
    );

    await logCrmActivity({
      travellerId: traveller.id,
      channel: "system",
      outcome: "handoff_reassigned",
      note: `B6: handoff not accepted in ${B6_HOURS}h — reassigned to ${nextId}.`,
      authorId: "system",
      automated: true,
    });

    try {
      const { recordCrmAssignEvent } = await import("./crmAssignAudit.js");
      const sentMs = traveller.handoffSentAt
        ? new Date(traveller.handoffSentAt).getTime()
        : now.getTime();
      await recordCrmAssignEvent({
        travellerId: traveller.id,
        dealId: traveller.legacyDealId ?? null,
        agentId: nextId,
        reason: pick.reason || "b6_timeout_reassign",
        metadata: { ...(pick.metadata ?? {}), source: "b6_reassign" },
        source: "b6_reassign",
        destinationLabel: traveller.destinationLabel,
        score: traveller.score,
        assignLatencyMs: Math.max(0, now.getTime() - sentMs),
      });
    } catch (err) {
      console.error("B6 assign audit failed", traveller.id, err);
    }

    reassigned += 1;
  }

  return { ok: true, reassigned, ranAt: now.toISOString() };
}
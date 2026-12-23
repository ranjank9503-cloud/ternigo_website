import { logDealCommunication, transitionDeal } from "../deals.js";
import { writeCrmAudit } from "./crmAudit.js";
import { logCrmActivity } from "./crmActivities.js";
import {
  DISPOSITION_CHANNELS,
  DISPOSITION_OUTCOMES,
  dealStatusFromPipeline,
} from "./crmPipelineMap.js";
import { getCrmPipelineConfig, stageForStatus } from "./crmPipelineConfig.js";
import { getTravellerById, patchTraveller } from "./travellers.js";
import { completeCrmTask } from "./crmTasks.js";

function mapOutcomeToDealChannel(channel) {
  const c = String(channel ?? "").toLowerCase();
  if (c === "whatsapp") return "whatsapp";
  if (c === "email") return "email";
  if (c === "meeting") return "email";
  return "call";
}

export async function applyTravellerDisposition(travellerId, body, actor) {
  const actorId = actor?.username ?? "";
  const channel = String(body.channel ?? "").toLowerCase();
  const outcome = String(body.outcome ?? "").toLowerCase();
  if (!DISPOSITION_CHANNELS.includes(channel)) {
    return { error: "Invalid channel.", status: 400 };
  }
  if (!DISPOSITION_OUTCOMES.includes(outcome)) {
    return { error: "Invalid outcome.", status: 400 };
  }

  const traveller = await getTravellerById(travellerId);
  if (!traveller) return { error: "Traveller not found.", status: 404 };

  const statusBefore = { stage: traveller.stage, status: traveller.status };
  const pipeline = await getCrmPipelineConfig();
  let status = body.status != null ? String(body.status).trim() : traveller.status;
  let stage =
    body.stage != null
      ? String(body.stage).trim()
      : stageForStatus(pipeline, status) || traveller.stage;
  const closedStatuses = new Set(["Lost", "Not interested", "Booked"]);
  const requiresFollowUp = !closedStatuses.has(status);

  let nextFollowUpAt = body.nextFollowUpAt ? new Date(body.nextFollowUpAt) : null;
  if (requiresFollowUp) {
    if (!nextFollowUpAt || Number.isNaN(nextFollowUpAt.getTime())) {
      return { error: "Pick a follow-up time from now on.", status: 400 };
    }
    if (nextFollowUpAt.getTime() <= Date.now()) {
      return { error: "Pick a time from now on.", status: 400 };
    }
  } else {
    nextFollowUpAt = null;
  }

  const reason = String(body.reason ?? "").trim();
  if ((status === "Lost" || status === "Not interested" || status === "On hold") && !reason) {
    return { error: "Reason is required for this status.", status: 400 };
  }

  const note = String(body.note ?? "").trim().slice(0, 2000);
  const firstContactAt =
    !traveller.firstContactAt && outcome !== "no_answer" ? new Date().toISOString() : null;

  const patched = await patchTraveller(
    travellerId,
    {
      nextFollowUpAt: nextFollowUpAt ? nextFollowUpAt.toISOString() : null,
      stage,
      status,
      firstContactAt,
      version: body.version ?? traveller.version,
    },
    actorId,
  );
  if (patched.error) return patched;

  const statusAfter = { stage, status };
  await logCrmActivity({
    travellerId,
    channel,
    outcome,
    reason,
    note,
    authorId: actorId,
    statusBefore,
    statusAfter,
  });

  const taskId = body.taskId ?? body.completeTaskId;
  if (taskId) {
    await completeCrmTask(taskId, { actorId, skipDisposition: true });
  }

  if (traveller.legacyDealId) {
    const dealStatus = dealStatusFromPipeline(stage, status);
    try {
      await logDealCommunication(traveller.legacyDealId, {
        channel: mapOutcomeToDealChannel(channel),
        direction: "outbound",
        note: [outcome, reason, note].filter(Boolean).join(" — "),
      });
    } catch {
      /* best effort */
    }
    if (dealStatus !== undefined) {
      const transitionBody = {
        toStatus: dealStatus,
        message: [outcome, reason, note].filter(Boolean).join(" — ").slice(0, 500),
        nextFollowUpAt: nextFollowUpAt ? nextFollowUpAt.toISOString() : undefined,
        lossReason:
          status === "Lost" || status === "Not interested" ? "OTHER" : undefined,
        snoozeNote: status === "On hold" ? reason : undefined,
        wakeUpDate:
          status === "On hold" && nextFollowUpAt ? nextFollowUpAt.toISOString() : undefined,
      };
      try {
        await transitionDeal(traveller.legacyDealId, transitionBody);
      } catch {
        /* deal SM may reject; traveller disposition still saved */
      }
    }
  }

  await writeCrmAudit({
    actorId,
    action: "disposition",
    entityType: "traveller",
    entityId: travellerId,
    before: statusBefore,
    after: statusAfter,
  });

  if (actorId) {
    const { awardXp } = await import("./crmGamification.js");
    await awardXp(actorId, "disposition_logged", travellerId).catch(() => {});
  }

  return { traveller: patched.traveller };
}
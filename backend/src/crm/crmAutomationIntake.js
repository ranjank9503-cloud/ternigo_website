import { getCrmAutoAssignConfig } from "../crmAutoAssignConfig.js";
import { isAfterHoursOrWeekend } from "../crmAgentAvailability.js";
import { deliverAutomatedMessage } from "./crmAutomationMessaging.js";
import { logCrmActivity } from "./crmActivities.js";
import { createCrmTask } from "./crmTasks.js";
import { findTravellerDuplicates, getTravellerById } from "./travellers.js";
import { upsertTravellerFromDeal } from "./travellers.js";
import { getDealById } from "../deals.js";

const INTAKE_CODES = ["A3", "A1", "A4", "A2"];

export async function runTravellerIntakeAutomations({
  travellerId,
  traveller: travellerIn,
  dealId = null,
  idempotencyPrefix,
  now = new Date(),
}) {
  let traveller = travellerIn;
  if (!traveller && travellerId) {
    traveller = await getTravellerById(travellerId);
  }
  if (!traveller && dealId) {
    const deal = await getDealById(dealId);
    if (deal) traveller = await upsertTravellerFromDeal(deal);
  }
  if (!traveller) return { ok: false, error: "no_traveller" };

  const prefix =
    idempotencyPrefix ||
    (dealId ? `ingest:deal:${dealId}` : `intake:traveller:${traveller.id}`);

  const { runAutomation } = await import("./crmAutomationEngine.js");
  const results = {};
  for (const code of INTAKE_CODES) {
    results[code] = await runAutomation(code, {
      now,
      triggerKind: "event",
      idempotencyKey: `${prefix}:${code}`,
      ctx: { traveller, dealId },
    });
  }
  return { ok: true, travellerId: traveller.id, results };
}

export async function runA3DuplicateFlag(_now, ctx) {
  const traveller = ctx?.traveller;
  if (!traveller) return { ok: true, skipped: true, reason: "no_traveller" };

  const dupes = await findTravellerDuplicates({
    phone: traveller.phoneE164,
    email: traveller.email,
    excludeId: traveller.id,
  });
  if (dupes.length === 0) return { ok: true, flagged: 0 };

  await logCrmActivity({
    travellerId: traveller.id,
    channel: "system",
    outcome: "duplicate_suspected",
    note: `A3: probable duplicate(s): ${dupes.map((d) => d.name || d.id).join(", ")}`,
    authorId: "system",
    automated: true,
  });

  await createCrmTask(
    {
      taskType: "Review",
      title: "A3: Review duplicate lead",
      description: `Matching record(s): ${dupes.map((d) => `${d.name} (${d.phoneE164 || d.email})`).join("; ")}`,
      ownerId: traveller.ownerId || "",
      travellerId: traveller.id,
      priority: "high",
      channel: "system",
    },
    "system",
  );

  return { ok: true, flagged: dupes.length, duplicateIds: dupes.map((d) => d.id) };
}

export async function runA1IntakeAck(_now, ctx) {
  const traveller = ctx?.traveller;
  if (!traveller) return { ok: true, skipped: true, reason: "no_traveller" };

  const config = await getCrmAutoAssignConfig();
  const { isCrmHolidayClosedNow } = await import("./crmBusinessHours.js");
  const holidayClosed = await isCrmHolidayClosedNow(_now);
  const afterHours = isAfterHoursOrWeekend(config, _now, holidayClosed);

  const dryRun = Boolean(ctx?.dryRun);
  const delivered = await deliverAutomatedMessage({
    traveller,
    templateCode: "A1_INTAKE_ACK",
    automationCode: "A1",
    dryRun,
  });

  return {
    ok: true,
    afterHours,
    ...delivered,
  };
}

export async function runA4AfterHours(_now, ctx) {
  const traveller = ctx?.traveller;
  if (!traveller) return { ok: true, skipped: true, reason: "no_traveller" };

  const config = await getCrmAutoAssignConfig();
  const { isCrmHolidayClosedNow } = await import("./crmBusinessHours.js");
  const holidayClosed = await isCrmHolidayClosedNow(_now);
  if (!isAfterHoursOrWeekend(config, _now, holidayClosed)) {
    return { ok: true, skipped: true, reason: "business_hours" };
  }

  const shiftStart = config.availability?.shiftStart ?? "09:00";
  const delivered = await deliverAutomatedMessage({
    traveller,
    templateCode: "A4_AFTER_HOURS",
    automationCode: "A4",
    variables: { shiftStart },
    dryRun: Boolean(ctx?.dryRun),
  });

  return { ok: true, ...delivered };
}

export async function runA2AssignNotify(_now, ctx) {
  const traveller = ctx?.traveller;
  if (!traveller) return { ok: true, skipped: true, reason: "no_traveller" };

  await deliverAutomatedMessage({
    traveller,
    templateCode: "A2_OWNER_ALERT",
    automationCode: "A2",
    dryRun: Boolean(ctx?.dryRun),
  });

  if (traveller.ownerId) {
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: "A2: First contact on new lead",
        description: traveller.assignmentReason || "New lead assigned — make first contact within SLA.",
        ownerId: traveller.ownerId,
        travellerId: traveller.id,
        priority: "high",
        dueAt: new Date(_now.getTime() + 20 * 60 * 1000).toISOString(),
        channel: "system",
      },
      "system",
    );
  }

  return { ok: true, ownerId: traveller.ownerId || null };
}
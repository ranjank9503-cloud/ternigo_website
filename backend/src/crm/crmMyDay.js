import { getPool } from "../db.js";
import { latestActivityNoteForTraveller } from "./crmActivities.js";
import { qualificationProgressForTraveller } from "./crmLeadQualification.js";
import { getLeadScoreWeights } from "./crmLeadScoreConfig.js";
import { getCrmProfileForAdminUser, teamMemberUsernames } from "./crmPermissions.js";
import { syncTravellersFromDeals } from "./crmSyncFromDeals.js";
import { countTasksDoneToday, listCrmTasks } from "./crmTasks.js";
import { listTravellers, travellerIsOpen } from "./travellers.js";

function startEndOfToday() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start, end, now: new Date() };
}

async function enrichQueueItem(t) {
  const note = await latestActivityNoteForTraveller(t.id);
  return {
    ...t,
    lastNote: note,
  };
}

export async function buildMyDayPayload(adminUser, { scope = "me" } = {}) {
  const pool = getPool();
  if (!pool) {
    return { error: "CRM v1 requires Postgres (DATABASE_URL).", status: 503 };
  }

  await syncTravellersFromDeals();

  const profile = await getCrmProfileForAdminUser(adminUser);
  const username = adminUser.username;
  let ownerIds = [username];
  if (scope === "team" && profile?.teamId) {
    const team = await teamMemberUsernames(profile.teamId);
    ownerIds = team.length ? team : ownerIds;
  }

  const travellers = (await listTravellers({ ownerIds })).filter(travellerIsOpen);
  const { start, end, now } = startEndOfToday();

  const overdue = [];
  const dueToday = [];
  const untouched = [];
  const noNextStep = [];

  for (const t of travellers) {
    if (!t.nextFollowUpAt) {
      noNextStep.push(t);
      continue;
    }
    const at = new Date(t.nextFollowUpAt);
    if (at < now) overdue.push(t);
    else if (at >= start && at <= end) dueToday.push(t);
    if (
      t.stage === "PRE_QUALIFIED" &&
      (t.status === "Untouched" || !t.firstContactAt)
    ) {
      untouched.push(t);
    }
  }

  const sortFollowUp = (a, b) =>
    new Date(a.nextFollowUpAt ?? 0) - new Date(b.nextFollowUpAt ?? 0);
  overdue.sort(sortFollowUp);
  dueToday.sort(sortFollowUp);
  untouched.sort((a, b) => new Date(a.createdAt ?? 0) - new Date(b.createdAt ?? 0));

  const tasksDueToday = await listCrmTasks({ ownerIds, status: "open" });
  const tasksTodayFiltered = tasksDueToday.filter((task) => {
    if (!task.dueAt) return false;
    const d = new Date(task.dueAt);
    return d >= start && d <= end;
  });

  const taskCounts = await countTasksDoneToday(ownerIds);

  const crmRole = profile?.crmRole ?? "travel_expert";
  const bookingsNeedYou =
    crmRole === "lqe" ? [] : await listBookingsNeedYou(ownerIds);

  let lqe = null;
  if (crmRole === "lqe") {
    const weights = await getLeadScoreWeights();
    const threshold = weights.qualifyThreshold ?? 50;
    const toQualify = [];
    const readyHandoff = [];
    const pendingHandoff = [];
    for (const t of travellers) {
      const q = qualificationProgressForTraveller(t, { qualifyThreshold: threshold });
      if (t.handoffStatus === "pending_accept") {
        pendingHandoff.push(t);
      } else if (q.readyToHandoff) {
        readyHandoff.push(t);
      } else if (t.stage === "PRE_QUALIFIED" || !q.fieldsComplete || !q.scoreOk) {
        toQualify.push(t);
      }
    }
    const byIncomplete = (a, b) => {
      const qa = qualificationProgressForTraveller(a, { qualifyThreshold: threshold });
      const qb = qualificationProgressForTraveller(b, { qualifyThreshold: threshold });
      if (qa.complete !== qb.complete) return qa.complete - qb.complete;
      return new Date(a.createdAt ?? 0) - new Date(b.createdAt ?? 0);
    };
    toQualify.sort(byIncomplete);
    readyHandoff.sort((a, b) => new Date(a.createdAt ?? 0) - new Date(b.createdAt ?? 0));
    pendingHandoff.sort((a, b) => new Date(a.handoffSentAt ?? 0) - new Date(b.handoffSentAt ?? 0));
    lqe = {
      qualifyThreshold: threshold,
      counts: {
        toQualify: toQualify.length,
        readyHandoff: readyHandoff.length,
        pendingHandoff: pendingHandoff.length,
      },
      toQualify: await Promise.all(toQualify.slice(0, 40).map(enrichQueueItem)),
      readyHandoff: await Promise.all(readyHandoff.slice(0, 30).map(enrichQueueItem)),
      pendingHandoff: await Promise.all(pendingHandoff.slice(0, 20).map(enrichQueueItem)),
    };
  }

  return {
    scope,
    crmRole,
    counts: {
      overdue: overdue.length,
      dueToday: dueToday.length,
      untouched: untouched.length,
      noNextStep: noNextStep.length,
      tasksDoneToday: taskCounts.done,
      tasksDueToday: tasksTodayFiltered.length,
    },
    followUpQueue: {
      overdue: await Promise.all(overdue.slice(0, 50).map(enrichQueueItem)),
      dueToday: await Promise.all(dueToday.slice(0, 50).map(enrichQueueItem)),
      untouched: await Promise.all(untouched.slice(0, 50).map(enrichQueueItem)),
    },
    noNextStep: noNextStep.slice(0, 20),
    tasksDueToday: tasksTodayFiltered.slice(0, 30),
    bookingsNeedYou,
    taskProgress: taskCounts,
    lqe,
  };
}

async function listBookingsNeedYou(ownerIds) {
  const pool = getPool();
  if (!pool) return [];
  const params = [];
  let joinDeal = "";
  if (ownerIds.length) {
    params.push(ownerIds);
    joinDeal = ` AND d.assigned_to = ANY($${params.length}::text[])`;
  }
  const result = await pool.query(
    `SELECT t.id, t.op_number, t.deal_id, t.contact_name, t.destination_label, t.departure_date,
            t.status, t.ops_pipeline_status, d.assigned_to
     FROM trip_operations t
     INNER JOIN deals d ON d.id = t.deal_id
     WHERE t.status NOT IN ('C7_COMPLETE', 'C_CANCELLED')${joinDeal}
     ORDER BY t.departure_date ASC NULLS LAST
     LIMIT 20`,
    params,
  );
  return result.rows.map((row) => {
    let reason = "In progress";
    if (row.ops_pipeline_status === "AWAITING_DEPOSIT") reason = "Awaiting deposit";
    else if (row.status === "C3_DOCUMENTS") reason = "Document missing";
    else if (row.status === "C2_SUPPLIERS") reason = "Partner pending";
    else if (row.status === "C4_PRE_DEPARTURE") reason = "Ready to travel";
    return {
      tripOperationId: row.id,
      dealId: row.deal_id,
      opNumber: row.op_number,
      contactName: row.contact_name,
      destinationLabel: row.destination_label,
      departureDate: row.departure_date,
      reason,
    };
  });
}
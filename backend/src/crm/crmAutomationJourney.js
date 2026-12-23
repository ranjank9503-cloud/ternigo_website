import { getPool } from "../db.js";
import { logCrmActivity } from "./crmActivities.js";
import { createCrmTask } from "./crmTasks.js";
import { getJourneyGatesByJourneyId } from "./crmJourneyGates.js";
import { getTravellerByLegacyDealId } from "./travellers.js";

const MS_DAY = 24 * 60 * 60 * 1000;

async function hasOpenTaskPrefix(travellerId, prefix) {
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

/**
 * E3 — Missing docs chase while trip op in C3_DOCUMENTS (5-day cadence MVP).
 */
export async function runE3DocumentChase(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, chased: 0 };

  const cutoff = new Date(now.getTime() - 5 * MS_DAY);
  const ops = await pool.query(
    `SELECT t.id AS op_id, t.deal_id, t.assigned_ops, t.departure_date, t.contact_name
     FROM trip_operations t
     WHERE t.status = 'C3_DOCUMENTS'
       AND t.status_changed_at < $1`,
    [cutoff.toISOString()],
  );

  let chased = 0;
  for (const row of ops.rows) {
    const dealId = row.deal_id;
    const traveller = await getTravellerByLegacyDealId(dealId);
    const travellerId = traveller?.id ?? null;
    if (travellerId && (await hasOpenTaskPrefix(travellerId, "E3:"))) continue;

    const { getJourneyByLegacyDealId } = await import("./journeys.js");
    const journey = await getJourneyByLegacyDealId(dealId);
    if (!journey) continue;

    const gates = await getJourneyGatesByJourneyId(journey.id);
    const docs = gates.gates?.checklist?.find((c) => c.id === "documents");
    if (!docs || docs.state === "done") continue;

    const ownerId = String(row.assigned_ops ?? traveller?.ownerId ?? "").trim();
    const label = row.contact_name || dealId.slice(0, 8);
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: `E3: Document chase — ${label}`,
        description:
          "Documents gate still open in C3 · remind traveller to upload passport/PAN in trip portal.",
        ownerId,
        travellerId,
        journeyId: journey.id,
        priority: "normal",
        channel: "whatsapp",
        dueAt: now.toISOString(),
      },
      "system",
    );
    chased += 1;
  }

  return { ok: true, chased };
}

/**
 * E6 — Departure within 14 days but ready-to-travel gates not green.
 */
export async function runE6ReadyToTravelAudit(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, flagged: 0 };

  const horizon = new Date(now.getTime() + 14 * MS_DAY);
  const journeys = await pool.query(
    `SELECT j.id, j.legacy_deal_id, j.destination_label, j.departure_date, j.owner_id
     FROM journeys j
     WHERE j.departure_date IS NOT NULL
       AND j.departure_date <= $1::date
       AND j.departure_date >= CURRENT_DATE
       AND j.legacy_deal_id IS NOT NULL`,
    [horizon.toISOString().slice(0, 10)],
  );

  let flagged = 0;
  for (const row of journeys.rows) {
    const gatesResult = await getJourneyGatesByJourneyId(row.id);
    if (gatesResult.gates?.ready) continue;

    const traveller = await getTravellerByLegacyDealId(row.legacy_deal_id);
    const travellerId = traveller?.id ?? null;
    if (travellerId && (await hasOpenTaskPrefix(travellerId, "E6:"))) continue;

    const blockers = (gatesResult.gates?.blockers ?? [])
      .map((b) => b.title)
      .slice(0, 4)
      .join(", ");
    const ownerId = String(row.owner_id ?? traveller?.ownerId ?? "").trim();
    const dest = row.destination_label || "Journey";
    await createCrmTask(
      {
        taskType: "Ops",
        title: `E6: Ready-to-travel gate — ${dest}`,
        description: `Departure ${row.departure_date} · blockers: ${blockers || "checklist"}`,
        ownerId,
        travellerId,
        journeyId: row.id,
        priority: "high",
        channel: "system",
        dueAt: now.toISOString(),
      },
      "system",
    );
    flagged += 1;
  }

  return { ok: true, flagged };
}

/** E1 — Traveller uploaded a document on L5 portal → owner review task. */
export async function runE1PortalDocumentUploaded(ctx = {}) {
  const dealId = ctx.dealId;
  const documentType = ctx.documentType;
  if (!dealId) return { ok: true, skipped: true };

  const traveller = await getTravellerByLegacyDealId(dealId);
  if (!traveller?.id) return { ok: true, skipped: true };

  const { getJourneyByLegacyDealId } = await import("./journeys.js");
  const journey = await getJourneyByLegacyDealId(dealId);

  const pool = getPool();
  if (pool) {
    const dup = await pool.query(
      `SELECT id FROM crm_tasks
       WHERE traveller_id = $1 AND status IN ('open','in_progress')
         AND title LIKE 'E1:%' AND description LIKE $2
       LIMIT 1`,
      [traveller.id, `%${documentType}%`],
    );
    if (dup.rows.length) return { ok: true, skipped: true };
  }

  await createCrmTask(
    {
      taskType: "Review",
      title: `E1: Portal upload — ${documentType}`,
      description: `L5b ${documentType} submitted · verify in journey documents tab.`,
      ownerId: traveller.ownerId ?? "",
      travellerId: traveller.id,
      journeyId: journey?.id ?? null,
      priority: "normal",
      channel: "system",
      dueAt: new Date().toISOString(),
    },
    "system",
  );

  return { ok: true };
}

/** E2 — Staff accepted a portal document → log + optional traveller notify task. */
export async function runE2DocumentVerified(ctx = {}) {
  const dealId = ctx.dealId;
  const documentType = String(ctx.documentType ?? "document");
  if (!dealId) return { ok: true, skipped: true };

  const traveller = await getTravellerByLegacyDealId(dealId);
  if (!traveller?.id) return { ok: true, skipped: true };

  const { getJourneyByLegacyDealId } = await import("./journeys.js");
  const journey = await getJourneyByLegacyDealId(dealId);

  await logCrmActivity({
    travellerId: traveller.id,
    journeyId: journey?.id ?? null,
    channel: "system",
    direction: "outbound",
    outcome: "document_verified",
    note: `E2: ${documentType} accepted · traveller may proceed with remaining checklist.`,
    authorId: "automation:E2",
    automated: true,
  });

  return { ok: true };
}

/** E4 — Document rejected → re-request task for owner. */
export async function runE4DocumentRejected(ctx = {}) {
  const dealId = ctx.dealId;
  const documentType = String(ctx.documentType ?? "document");
  const reviewerNote = String(ctx.reviewerNote ?? "").slice(0, 500);
  if (!dealId) return { ok: true, skipped: true };

  const traveller = await getTravellerByLegacyDealId(dealId);
  if (!traveller?.id) return { ok: true, skipped: true };

  const { getJourneyByLegacyDealId } = await import("./journeys.js");
  const journey = await getJourneyByLegacyDealId(dealId);

  if (await hasOpenTaskPrefix(traveller.id, "E4:")) {
    return { ok: true, skipped: true, reason: "task_exists" };
  }

  await createCrmTask(
    {
      taskType: "Follow-up",
      title: `E4: Re-request ${documentType}`,
      description: reviewerNote
        ? `Rejected: ${reviewerNote}`
        : "Ask traveller to re-upload on trip portal.",
      ownerId: traveller.ownerId ?? "",
      travellerId: traveller.id,
      journeyId: journey?.id ?? null,
      priority: "high",
      channel: "whatsapp",
      dueAt: new Date().toISOString(),
    },
    "system",
  );

  return { ok: true };
}

/** E5 — Visa / docs deadline T-21 before departure. */
export async function runE5VisaDeadlineChase(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, chased: 0 };

  const horizon = new Date(now.getTime() + 21 * MS_DAY);
  const rows = await pool.query(
    `SELECT j.id, j.legacy_deal_id, j.destination_label, j.departure_date, j.owner_id, t.status AS op_status
     FROM journeys j
     JOIN trip_operations t ON t.deal_id = j.legacy_deal_id
     WHERE j.departure_date IS NOT NULL
       AND j.departure_date <= $1::date
       AND j.departure_date >= CURRENT_DATE
       AND t.status IN ('C2_SUPPLIERS', 'C3_DOCUMENTS')`,
    [horizon.toISOString().slice(0, 10)],
  );

  let chased = 0;
  for (const row of rows.rows) {
    const gates = await getJourneyGatesByJourneyId(row.id);
    const docs = gates.gates?.checklist?.find((c) => c.id === "documents");
    if (docs?.state === "done") continue;

    const traveller = row.legacy_deal_id
      ? await getTravellerByLegacyDealId(row.legacy_deal_id)
      : null;
    const travellerId = traveller?.id ?? null;
    if (!travellerId || (await hasOpenTaskPrefix(travellerId, "E5:"))) continue;

    const ownerId = String(row.owner_id ?? traveller.ownerId ?? "").trim();
    await createCrmTask(
      {
        taskType: "Ops",
        title: `E5: Visa & docs T-21 — ${row.destination_label || "Journey"}`,
        description: `Departure ${row.departure_date} · complete FM6 checklist and visa steps.`,
        ownerId,
        travellerId,
        journeyId: row.id,
        priority: "high",
        channel: "system",
        dueAt: now.toISOString(),
      },
      "system",
    );
    chased += 1;
  }

  return { ok: true, chased };
}

/** E7 — Ready-to-travel green → send travel kit comms task. */
export async function runE7TravelKitReady(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, notified: 0 };

  const journeys = await pool.query(
    `SELECT j.id, j.legacy_deal_id, j.destination_label, j.owner_id
     FROM journeys j
     JOIN trip_operations t ON t.deal_id = j.legacy_deal_id
     WHERE t.status = 'C4_PRE_DEPARTURE'
       AND j.departure_date >= CURRENT_DATE`,
  );

  let notified = 0;
  for (const row of journeys.rows) {
    const gatesResult = await getJourneyGatesByJourneyId(row.id);
    if (!gatesResult.gates?.ready) continue;

    const traveller = row.legacy_deal_id
      ? await getTravellerByLegacyDealId(row.legacy_deal_id)
      : null;
    const travellerId = traveller?.id ?? null;
    if (!travellerId || (await hasOpenTaskPrefix(travellerId, "E7:"))) continue;

    const ownerId = String(row.owner_id ?? traveller.ownerId ?? "").trim();
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: `E7: Send travel kit — ${row.destination_label || "Journey"}`,
        description: "All gates green · share itinerary + vouchers on L5 travel kit tab.",
        ownerId,
        travellerId,
        journeyId: row.id,
        priority: "normal",
        channel: "whatsapp",
        dueAt: now.toISOString(),
      },
      "system",
    );
    notified += 1;
  }

  return { ok: true, notified };
}

/** E8 — Co-travellers listed but passport not on file. */
export async function runE8CoTravellerDocsChase(now = new Date()) {
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true, chased: 0 };

  const rows = await pool.query(
    `SELECT ct.journey_id, COUNT(*)::int AS n, j.legacy_deal_id, j.owner_id, j.destination_label
     FROM crm_journey_co_travellers ct
     JOIN journeys j ON j.id = ct.journey_id
     JOIN trip_operations t ON t.deal_id = j.legacy_deal_id
     WHERE t.status IN ('C3_DOCUMENTS', 'C4_PRE_DEPARTURE')
       AND (ct.passport_name IS NULL OR ct.passport_name = '')
     GROUP BY ct.journey_id, j.legacy_deal_id, j.owner_id, j.destination_label
     LIMIT 25`,
  );

  let chased = 0;
  for (const row of rows.rows) {
    const traveller = row.legacy_deal_id
      ? await getTravellerByLegacyDealId(row.legacy_deal_id)
      : null;
    const travellerId = traveller?.id ?? null;
    if (!travellerId || (await hasOpenTaskPrefix(travellerId, "E8:"))) continue;

    const ownerId = String(row.owner_id ?? traveller.ownerId ?? "").trim();
    await createCrmTask(
      {
        taskType: "Follow-up",
        title: `E8: Co-traveller passport — ${row.destination_label || "Journey"}`,
        description: `${row.n} co-traveller(s) missing passport name · collect in L3 documents tab.`,
        ownerId,
        travellerId,
        journeyId: row.journey_id,
        priority: "normal",
        channel: "whatsapp",
        dueAt: now.toISOString(),
      },
      "system",
    );
    chased += 1;
  }

  return { ok: true, chased };
}

/** E9 — Flight schedule change (webhook) or integration unhealthy sweep. */
export async function runE9FlightScheduleAlert(ctx = {}) {
  if (ctx.scheduleChange) {
    return {
      ok: true,
      scheduleChange: true,
      dealId: ctx.dealId ?? null,
      summary: ctx.summary ?? "",
    };
  }

  const flightUrl = String(process.env.CRM_FLIGHT_STATUS_API_URL ?? "").trim();
  const webhookOnly =
    String(process.env.CRM_FLIGHT_WEBHOOK_ENABLED ?? "true").toLowerCase() !== "false";
  const disconnected = Boolean(ctx.forceAlert) || (!flightUrl && !webhookOnly);

  if (!disconnected) return { ok: true, skipped: true, reason: "flight_ok" };

  const pool = getPool();
  if (pool) {
    const dup = await pool.query(
      `SELECT id FROM crm_tasks
       WHERE title LIKE 'E9:%' AND status IN ('open','in_progress')
         AND created_at >= NOW() - interval '24 hours'
       LIMIT 1`,
    );
    if (dup.rows.length) return { ok: true, skipped: true, reason: "task_exists" };
  }

  await createCrmTask(
    {
      taskType: "Review",
      title: "E9: Reconnect flight status",
      description:
        "Flight-status channel disconnected · E9/F4 checks failing · reconnect in AU10 integrations.",
      ownerId: "",
      priority: "high",
      channel: "system",
      dueAt: new Date().toISOString(),
    },
    "system",
  );

  return { ok: true, alerted: true };
}

/** E10 — FM6 destination rules changed → spot-check open journeys. */
export async function runE10DestinationRulesChanged(ctx = {}) {
  const destinationSlug = String(ctx.destinationSlug ?? "").trim();
  const pool = getPool();
  if (!pool) return { ok: true, skipped: true };

  const params = [];
  let destFilter = "";
  if (destinationSlug) {
    params.push(`%${destinationSlug.replace(/_/g, "%")}%`);
    destFilter = ` AND LOWER(j.destination_label) LIKE LOWER($${params.length})`;
  }

  const journeys = await pool.query(
    `SELECT j.id, j.journey_number, j.owner_id, j.destination_label
     FROM journeys j
     JOIN trip_operations t ON t.deal_id = j.legacy_deal_id
     WHERE t.status IN ('C2_SUPPLIERS', 'C3_DOCUMENTS', 'C4_PRE_DEPARTURE')${destFilter}
     LIMIT 12`,
    params,
  );

  let tasks = 0;
  for (const row of journeys.rows) {
    const title = `E10: Doc rules review — ${row.journey_number || row.id.slice(0, 8)}`;
    const dup = await pool.query(
      `SELECT id FROM crm_tasks WHERE title = $1 AND status IN ('open','in_progress') LIMIT 1`,
      [title],
    );
    if (dup.rows.length) continue;
    await createCrmTask(
      {
        taskType: "Review",
        title,
        description: `FM6 rules updated${destinationSlug ? ` for ${destinationSlug}` : ""} · re-check traveller checklist.`,
        ownerId: row.owner_id ?? "",
        journeyId: row.id,
        priority: "normal",
        channel: "system",
        dueAt: new Date().toISOString(),
      },
      "system",
    );
    tasks += 1;
  }

  return { ok: true, tasks };
}
import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";
import { writeCrmAudit } from "./crmAudit.js";
import { ensureJourneyForDeal } from "./journeys.js";
import { pipelineFromDealStatus, isOpenPipeline } from "./crmPipelineMap.js";
import { latestActivityNoteForTraveller } from "./crmActivities.js";
import { qualificationProgressForTraveller } from "./crmLeadQualification.js";
import { getLeadScoreWeights } from "./crmLeadScoreConfig.js";

export function normalizePhoneE164(raw) {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `+91${digits}`;
  if (digits.startsWith("91") && digits.length === 12) return `+${digits}`;
  if (String(raw ?? "").trim().startsWith("+")) return `+${digits}`;
  return `+${digits}`;
}

function mapTravellerRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    legacyDealId: row.legacy_deal_id ?? null,
    ownerId: row.owner_id ?? "",
    name: row.name ?? "",
    phoneE164: row.phone_e164 ?? "",
    email: row.email ?? "",
    whatsappOptIn: Boolean(row.whatsapp_opt_in),
    stage: row.stage,
    status: row.status,
    score: row.score != null ? Number(row.score) : null,
    nextFollowUpAt: row.next_follow_up_at
      ? new Date(row.next_follow_up_at).toISOString()
      : null,
    firstContactAt: row.first_contact_at
      ? new Date(row.first_contact_at).toISOString()
      : null,
    leadSource: row.lead_source ?? "",
    sourceClass: row.source_class ?? "company",
    destinationLabel: row.destination_label ?? "",
    budgetBand: row.budget_band ?? "",
    tripSummary: row.trip_summary ?? "",
    departureDate: row.departure_date
      ? new Date(row.departure_date).toISOString().slice(0, 10)
      : null,
    travelersCount: row.travelers_count != null ? Number(row.travelers_count) : null,
    decisionMaker: row.decision_maker ?? "",
    assignmentReason: row.assignment_reason ?? "",
    handoffStatus: row.handoff_status ?? "",
    handoffToId: row.handoff_to_id ?? "",
    handoffNote: row.handoff_note ?? "",
    handoffSentAt: row.handoff_sent_at
      ? new Date(row.handoff_sent_at).toISOString()
      : null,
    handoffAcceptedAt: row.handoff_accepted_at
      ? new Date(row.handoff_accepted_at).toISOString()
      : null,
    handoffRating: row.handoff_rating != null ? Number(row.handoff_rating) : null,
    slaWarningAt: row.sla_warning_at ? new Date(row.sla_warning_at).toISOString() : null,
    slaFirstTouchBreachedAt: row.sla_first_touch_breached_at
      ? new Date(row.sla_first_touch_breached_at).toISOString()
      : null,
    slaBreachCount: Number(row.sla_breach_count ?? 0),
    version: Number(row.version ?? 1),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
  };
}

export async function getTravellerById(id) {
  const pool = getPool();
  if (!pool) return null;
  const result = await pool.query(`SELECT * FROM travellers WHERE id = $1`, [id]);
  return mapTravellerRow(result.rows[0]);
}

export async function getTravellerByLegacyDealId(dealId) {
  const pool = getPool();
  if (!pool || !dealId) return null;
  const result = await pool.query(`SELECT * FROM travellers WHERE legacy_deal_id = $1 LIMIT 1`, [
    dealId,
  ]);
  return mapTravellerRow(result.rows[0]);
}

export async function findTravellerDuplicates({ phone, email, excludeId = null } = {}) {
  const pool = getPool();
  if (!pool) return [];
  const phoneE164 = normalizePhoneE164(phone);
  const emailNorm = String(email ?? "").trim().toLowerCase();
  if (!phoneE164 && !emailNorm) return [];

  const params = [];
  const clauses = [];
  if (phoneE164) {
    params.push(phoneE164);
    clauses.push(`phone_e164 = $${params.length}`);
  }
  if (emailNorm) {
    params.push(emailNorm);
    clauses.push(`LOWER(email) = $${params.length}`);
  }
  if (excludeId) {
    params.push(excludeId);
    clauses.push(`id <> $${params.length}`);
  }
  const result = await pool.query(
    `SELECT * FROM travellers WHERE (${clauses.join(" OR ")}) ORDER BY updated_at DESC LIMIT 5`,
    params,
  );
  return result.rows.map(mapTravellerRow);
}

export async function createTraveller(body, actorId = "") {
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };

  const name = String(body.name ?? "").trim();
  const phoneE164 = normalizePhoneE164(body.phone ?? body.phoneE164);
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!name) return { error: "Name is required.", status: 400 };
  if (!phoneE164 && !email) {
    return { error: "Phone or email is required.", status: 400 };
  }

  const dupes = await findTravellerDuplicates({ phone: phoneE164, email });
  if (dupes.length > 0 && !body.allowDuplicate) {
    return {
      error: "A traveller with this phone or email already exists.",
      status: 409,
      duplicates: dupes,
    };
  }

  const ownerId = String(body.ownerId ?? actorId ?? "").trim();
  const id = randomUUID();
  const result = await pool.query(
    `INSERT INTO travellers (
      id, owner_id, name, phone_e164, email, stage, status, lead_source, source_class,
      destination_label, budget_band, trip_summary, next_follow_up_at, created_by, updated_by
    ) VALUES ($1,$2,$3,$4,$5,'PRE_QUALIFIED','Untouched',$6,$7,$8,$9,$10,$11,$12,$12)
    RETURNING *`,
    [
      id,
      ownerId,
      name,
      phoneE164,
      email,
      String(body.leadSource ?? "").trim(),
      String(body.sourceClass ?? "company").trim(),
      String(body.destinationLabel ?? "").trim(),
      String(body.budgetBand ?? "").trim(),
      String(body.tripSummary ?? "").trim(),
      body.nextFollowUpAt ?? null,
      actorId || "api",
    ],
  );
  const traveller = mapTravellerRow(result.rows[0]);
  await writeCrmAudit({
    actorId,
    action: "create",
    entityType: "traveller",
    entityId: traveller.id,
    after: traveller,
  });

  try {
    const { runTravellerIntakeAutomations } = await import("./crmAutomationIntake.js");
    await runTravellerIntakeAutomations({
      traveller,
      idempotencyPrefix: `intake:traveller:${traveller.id}`,
    });
  } catch (err) {
    console.error("CRM intake automations failed", traveller.id, err);
  }

  return { traveller };
}

export async function listTravellers({ ownerIds = [], limit = 500 } = {}) {
  const pool = getPool();
  if (!pool) return [];
  const params = [];
  let where = "1=1";
  if (ownerIds.length > 0) {
    params.push(ownerIds);
    where += ` AND owner_id = ANY($${params.length}::text[])`;
  }
  params.push(Math.min(limit, 5000));
  const result = await pool.query(
    `SELECT * FROM travellers WHERE ${where} ORDER BY next_follow_up_at ASC NULLS LAST LIMIT $${params.length}`,
    params,
  );
  return result.rows.map(mapTravellerRow);
}

export async function enrichTravellerListItem(t) {
  const [enriched] = await enrichTravellerListItems([t]);
  return enriched ?? t;
}

/** List endpoints — fetch lead-score weights once per response. */
export async function enrichTravellerListItems(travellers) {
  if (!travellers?.length) return [];
  const weights = await getLeadScoreWeights();
  const qualifyThreshold = weights.qualifyThreshold ?? 50;
  return Promise.all(
    travellers.map(async (t) => {
      const note = await latestActivityNoteForTraveller(t.id);
      const qualification = qualificationProgressForTraveller(t, { qualifyThreshold });
      return { ...t, lastNote: note, qualification };
    }),
  );
}

export async function upsertTravellerFromDeal(deal) {
  const pool = getPool();
  if (!pool || !deal?.id) return null;

  const pipeline = pipelineFromDealStatus(deal.status);
  const phone = normalizePhoneE164(deal.contactPhone);
  const email = String(deal.contactEmail ?? "").trim().toLowerCase();

  const existing = await pool.query(
    `SELECT * FROM travellers WHERE legacy_deal_id = $1
     OR ($2 <> '' AND phone_e164 = $2)
     OR ($3 <> '' AND LOWER(email) = $3)
     LIMIT 1`,
    [deal.id, phone, email],
  );
  const row = existing.rows[0];
  const tripSummary = [deal.destinationLabel, deal.duration, deal.travelers ? `${deal.travelers} pax` : ""]
    .filter(Boolean)
    .join(" · ");

  if (row) {
    const result = await pool.query(
      `UPDATE travellers SET
        legacy_deal_id = COALESCE(legacy_deal_id, $2),
        owner_id = $3,
        name = $4,
        phone_e164 = CASE WHEN $5 <> '' THEN $5 ELSE phone_e164 END,
        email = CASE WHEN $6 <> '' THEN $6 ELSE email END,
        stage = $7,
        status = $8,
        score = $9,
        next_follow_up_at = $10,
        first_contact_at = $11,
        destination_label = $12,
        trip_summary = $13,
        updated_at = NOW()
      WHERE id = $1
      RETURNING *`,
      [
        row.id,
        deal.id,
        deal.assignedTo ?? "",
        deal.contactName ?? "",
        phone,
        email,
        pipeline.stage,
        pipeline.status,
        deal.leadScoreFinal ?? deal.leadScoreBase ?? null,
        deal.nextFollowUpAt ?? null,
        deal.firstContactMadeAt ?? null,
        deal.destinationLabel ?? "",
        tripSummary,
      ],
    );
    const traveller = mapTravellerRow(result.rows[0]);
    await ensureJourneyForDeal(deal, traveller.id);
    return traveller;
  }

  const id = randomUUID();
  const result = await pool.query(
    `INSERT INTO travellers (
      id, legacy_deal_id, owner_id, name, phone_e164, email, stage, status, score,
      next_follow_up_at, first_contact_at, destination_label, trip_summary, created_by, updated_by
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'sync','sync')
    RETURNING *`,
    [
      id,
      deal.id,
      deal.assignedTo ?? "",
      deal.contactName ?? "",
      phone,
      email,
      pipeline.stage,
      pipeline.status,
      deal.leadScoreFinal ?? deal.leadScoreBase ?? null,
      deal.nextFollowUpAt ?? null,
      deal.firstContactMadeAt ?? null,
      deal.destinationLabel ?? "",
      tripSummary,
    ],
  );
  const traveller = mapTravellerRow(result.rows[0]);
  await ensureJourneyForDeal(deal, traveller.id);
  return traveller;
}

export function travellerIsOpen(t) {
  return isOpenPipeline(t.stage, t.status);
}

export async function patchTraveller(
  id,
  patch,
  actorId = "",
) {
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };

  const current = await getTravellerById(id);
  if (!current) return { error: "Traveller not found.", status: 404 };
  if (patch.version != null && Number(patch.version) !== current.version) {
    return { error: "This lead changed a moment ago. Reload and try again.", status: 409 };
  }

  if (patch.phone != null || patch.phoneE164 != null || patch.email != null) {
    const phoneE164 =
      patch.phone != null || patch.phoneE164 != null
        ? normalizePhoneE164(patch.phone ?? patch.phoneE164)
        : current.phoneE164;
    const email =
      patch.email != null ? String(patch.email).trim().toLowerCase() : current.email;
    const dupes = await findTravellerDuplicates({
      phone: phoneE164,
      email,
      excludeId: id,
    });
    if (dupes.length > 0) {
      return {
        error: "Another traveller already uses this phone or email.",
        status: 409,
        duplicates: dupes,
      };
    }
  }

  const result = await pool.query(
    `UPDATE travellers SET
      name = COALESCE($2, name),
      phone_e164 = COALESCE($3, phone_e164),
      email = COALESCE($4, email),
      owner_id = COALESCE($5, owner_id),
      next_follow_up_at = COALESCE($6, next_follow_up_at),
      stage = COALESCE($7, stage),
      status = COALESCE($8, status),
      first_contact_at = COALESCE($9, first_contact_at),
      destination_label = COALESCE($10, destination_label),
      budget_band = COALESCE($11, budget_band),
      trip_summary = COALESCE($12, trip_summary),
      lead_source = COALESCE($13, lead_source),
      departure_date = COALESCE($14, departure_date),
      travelers_count = COALESCE($15, travelers_count),
      decision_maker = COALESCE($16, decision_maker),
      assignment_reason = COALESCE($17, assignment_reason),
      handoff_status = COALESCE($18, handoff_status),
      handoff_to_id = COALESCE($19, handoff_to_id),
      handoff_note = COALESCE($20, handoff_note),
      handoff_sent_at = COALESCE($21, handoff_sent_at),
      handoff_accepted_at = COALESCE($22, handoff_accepted_at),
      handoff_rating = COALESCE($23, handoff_rating),
      score = COALESCE($24, score),
      version = version + 1,
      updated_at = NOW(),
      updated_by = $25
     WHERE id = $1
     RETURNING *`,
    [
      id,
      patch.name != null ? String(patch.name).trim() : null,
      patch.phone != null || patch.phoneE164 != null
        ? normalizePhoneE164(patch.phone ?? patch.phoneE164)
        : null,
      patch.email != null ? String(patch.email).trim().toLowerCase() : null,
      patch.ownerId != null ? String(patch.ownerId).trim() : null,
      patch.nextFollowUpAt !== undefined ? patch.nextFollowUpAt : null,
      patch.stage ?? null,
      patch.status ?? null,
      patch.firstContactAt !== undefined ? patch.firstContactAt : null,
      patch.destinationLabel != null ? String(patch.destinationLabel).trim() : null,
      patch.budgetBand != null ? String(patch.budgetBand).trim() : null,
      patch.tripSummary != null ? String(patch.tripSummary).trim() : null,
      patch.leadSource != null ? String(patch.leadSource).trim() : null,
      patch.departureDate !== undefined ? patch.departureDate : null,
      patch.travelersCount !== undefined ? patch.travelersCount : null,
      patch.decisionMaker != null ? String(patch.decisionMaker).trim() : null,
      patch.assignmentReason != null ? String(patch.assignmentReason).trim() : null,
      patch.handoffStatus !== undefined ? patch.handoffStatus : null,
      patch.handoffToId !== undefined ? patch.handoffToId : null,
      patch.handoffNote !== undefined ? patch.handoffNote : null,
      patch.handoffSentAt !== undefined ? patch.handoffSentAt : null,
      patch.handoffAcceptedAt !== undefined ? patch.handoffAcceptedAt : null,
      patch.handoffRating !== undefined ? patch.handoffRating : null,
      patch.score !== undefined ? patch.score : null,
      actorId,
    ],
  );
  const traveller = mapTravellerRow(result.rows[0]);
  await writeCrmAudit({
    actorId,
    action: "update",
    entityType: "traveller",
    entityId: id,
    before: current,
    after: traveller,
  });
  return { traveller };
}

function coalesceField(primary, duplicate, key) {
  const p = primary?.[key];
  if (p != null && String(p).trim() !== "") return p;
  return duplicate?.[key] ?? p;
}

/**
 * Merge duplicate traveller into primary (PRD dedupe). Moves journeys, activities, tasks; deletes duplicate.
 */
export async function mergeTravellersIntoPrimary(primaryId, duplicateId, actorId = "") {
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };
  if (primaryId === duplicateId) {
    return { error: "Cannot merge a traveller into itself.", status: 400 };
  }

  const primary = await getTravellerById(primaryId);
  const duplicate = await getTravellerById(duplicateId);
  if (!primary) return { error: "Primary traveller not found.", status: 404 };
  if (!duplicate) return { error: "Duplicate traveller not found.", status: 404 };

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(`UPDATE journeys SET traveller_id = $1 WHERE traveller_id = $2`, [
      primaryId,
      duplicateId,
    ]);
    await client.query(`UPDATE crm_activities SET traveller_id = $1 WHERE traveller_id = $2`, [
      primaryId,
      duplicateId,
    ]);
    await client.query(`UPDATE crm_tasks SET traveller_id = $1 WHERE traveller_id = $2`, [
      primaryId,
      duplicateId,
    ]);

    if (duplicate.legacyDealId && !primary.legacyDealId) {
      await client.query(`UPDATE travellers SET legacy_deal_id = NULL WHERE id = $1`, [duplicateId]);
      await client.query(`UPDATE travellers SET legacy_deal_id = $2 WHERE id = $1`, [
        primaryId,
        duplicate.legacyDealId,
      ]);
    }

    const patch = {
      name: coalesceField(primary, duplicate, "name"),
      phoneE164: coalesceField(primary, duplicate, "phoneE164"),
      email: coalesceField(primary, duplicate, "email"),
      destinationLabel: coalesceField(primary, duplicate, "destinationLabel"),
      budgetBand: coalesceField(primary, duplicate, "budgetBand"),
      tripSummary: coalesceField(primary, duplicate, "tripSummary"),
      leadSource: coalesceField(primary, duplicate, "leadSource"),
      decisionMaker: coalesceField(primary, duplicate, "decisionMaker"),
      departureDate: primary.departureDate ?? duplicate.departureDate,
      travelersCount: primary.travelersCount ?? duplicate.travelersCount,
      version: primary.version,
    };

    await client.query(`DELETE FROM travellers WHERE id = $1`, [duplicateId]);
    await client.query("COMMIT");

    const patched = await patchTraveller(primaryId, patch, actorId);
    await writeCrmAudit({
      actorId,
      action: "merge",
      entityType: "traveller",
      entityId: primaryId,
      before: { duplicateId, duplicate },
      after: patched.traveller,
    });

    return { traveller: patched.traveller, mergedId: duplicateId };
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("traveller merge error", err);
    return { error: "Merge failed.", status: 500 };
  } finally {
    client.release();
  }
}
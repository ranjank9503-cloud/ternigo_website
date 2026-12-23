import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";
import { writeCrmAudit } from "./crmAudit.js";
import { nextJourneyNumber } from "./crmSequences.js";

function mapJourneyRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    journeyNumber: row.journey_number,
    travellerId: row.traveller_id,
    legacyDealId: row.legacy_deal_id ?? null,
    ownerId: row.owner_id ?? "",
    destinationLabel: row.destination_label ?? "",
    journeyStatus: row.journey_status ?? "Planning",
    departureDate: row.departure_date
      ? new Date(row.departure_date).toISOString().slice(0, 10)
      : null,
    returnDate: row.return_date ? new Date(row.return_date).toISOString().slice(0, 10) : null,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
  };
}

export async function getJourneyById(id) {
  const pool = getPool();
  if (!pool) return null;
  const result = await pool.query(`SELECT * FROM journeys WHERE id = $1`, [id]);
  return mapJourneyRow(result.rows[0]);
}

export async function getJourneyByLegacyDealId(dealId) {
  const pool = getPool();
  if (!pool || !dealId) return null;
  const result = await pool.query(`SELECT * FROM journeys WHERE legacy_deal_id = $1 LIMIT 1`, [
    dealId,
  ]);
  return mapJourneyRow(result.rows[0]);
}

export async function listJourneysForTraveller(travellerId) {
  const pool = getPool();
  if (!pool) return [];
  const result = await pool.query(
    `SELECT * FROM journeys WHERE traveller_id = $1 ORDER BY created_at DESC`,
    [travellerId],
  );
  return result.rows.map(mapJourneyRow);
}

export async function createJourney({
  travellerId,
  legacyDealId = null,
  ownerId = "",
  destinationLabel = "",
  journeyStatus = "Planning",
  departureDate = null,
  returnDate = null,
  actorId = "",
}) {
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };
  if (!travellerId) return { error: "travellerId is required.", status: 400 };

  if (legacyDealId) {
    const existing = await getJourneyByLegacyDealId(legacyDealId);
    if (existing) return { journey: existing };
  }

  const id = randomUUID();
  const journeyNumber = await nextJourneyNumber();
  const result = await pool.query(
    `INSERT INTO journeys (
      id, journey_number, traveller_id, legacy_deal_id, owner_id,
      destination_label, journey_status, departure_date, return_date
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
    RETURNING *`,
    [
      id,
      journeyNumber,
      travellerId,
      legacyDealId,
      ownerId,
      destinationLabel,
      journeyStatus,
      departureDate,
      returnDate,
    ],
  );
  const journey = mapJourneyRow(result.rows[0]);
  await writeCrmAudit({
    actorId,
    action: "create",
    entityType: "journey",
    entityId: journey.id,
    after: journey,
  });
  return { journey };
}

/** Create or return journey when a deal has trip context (Phase 0 bridge). */
export async function ensureJourneyForDeal(deal, travellerId, actorId = "sync") {
  if (!deal?.id || !travellerId) return null;
  const existing = await getJourneyByLegacyDealId(deal.id);
  if (existing) return existing;

  const hasTrip =
    String(deal.destinationLabel ?? "").trim() ||
    deal.departureDate ||
    String(deal.duration ?? "").trim();
  if (!hasTrip) return null;

  const created = await createJourney({
    travellerId,
    legacyDealId: deal.id,
    ownerId: deal.assignedTo ?? "",
    destinationLabel: deal.destinationLabel ?? "",
    journeyStatus: deal.status === "CLOSED_WON" ? "Booked" : "Planning",
    departureDate: deal.departureDate ?? null,
    actorId,
  });
  return created.journey ?? null;
}
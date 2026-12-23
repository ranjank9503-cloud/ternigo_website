import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";
import { getJourneyById } from "./journeys.js";
import { writeCrmAudit } from "./crmAudit.js";

function mapCoTraveller(row) {
  if (!row) return null;
  return {
    id: row.id,
    journeyId: row.journey_id,
    displayName: row.display_name,
    relationship: row.relationship ?? "",
    phone: row.phone ?? "",
    passportName: row.passport_name ?? "",
    dateOfBirth: row.date_of_birth
      ? String(row.date_of_birth).slice(0, 10)
      : null,
    sortOrder: row.sort_order ?? 0,
    createdAt: row.created_at?.toISOString?.() ?? row.created_at,
    updatedAt: row.updated_at?.toISOString?.() ?? row.updated_at,
  };
}

export async function listCoTravellers(journeyId) {
  const pool = getPool();
  if (!pool) return [];
  const result = await pool.query(
    `SELECT * FROM crm_journey_co_travellers
     WHERE journey_id = $1
     ORDER BY sort_order ASC, created_at ASC`,
    [journeyId],
  );
  return result.rows.map(mapCoTraveller);
}

export async function replaceCoTravellers(journeyId, rows, actorId = "") {
  const journey = await getJourneyById(journeyId);
  if (!journey) return { error: "Journey not found.", status: 404 };
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };

  const list = Array.isArray(rows) ? rows : [];
  await pool.query(`DELETE FROM crm_journey_co_travellers WHERE journey_id = $1`, [journeyId]);

  const saved = [];
  let order = 0;
  for (const raw of list) {
    const displayName = String(raw.displayName ?? raw.display_name ?? "").trim();
    if (!displayName) continue;
    const id = raw.id && String(raw.id).length > 8 ? raw.id : randomUUID();
    const relationship = String(raw.relationship ?? "").slice(0, 80);
    const phone = String(raw.phone ?? "").slice(0, 40);
    const passportName = String(raw.passportName ?? raw.passport_name ?? "").slice(0, 200);
    const dob = raw.dateOfBirth ?? raw.date_of_birth ?? null;
    await pool.query(
      `INSERT INTO crm_journey_co_travellers (
         id, journey_id, display_name, relationship, phone, passport_name, date_of_birth, sort_order
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [id, journeyId, displayName.slice(0, 200), relationship, phone, passportName, dob, order],
    );
    order += 1;
    saved.push({ id, displayName });
  }

  await writeCrmAudit({
    actorId,
    action: "co_travellers_replace",
    entityType: "journey",
    entityId: journeyId,
    after: { count: saved.length },
  });

  return { coTravellers: await listCoTravellers(journeyId) };
}
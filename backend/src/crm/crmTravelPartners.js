import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";
import { writeCrmAudit } from "./crmAudit.js";

const CATEGORIES = new Set([
  "hotels",
  "dmc",
  "transport",
  "activities",
  "flights",
]);

function mapRosterRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    destinationLabel: row.destination_label ?? "",
    contactName: row.contact_name ?? "",
    email: row.email ?? "",
    phone: row.phone ?? "",
    contractStatus: row.contract_status ?? "active",
    rating: row.rating != null ? Number(row.rating) : null,
    notes: row.notes ?? "",
    active: row.active !== false,
    createdAt: row.created_at?.toISOString?.() ?? row.created_at,
    updatedAt: row.updated_at?.toISOString?.() ?? row.updated_at,
  };
}

export async function listPartnerRoster({ category = null, activeOnly = true } = {}) {
  const pool = getPool();
  if (!pool) return [];

  const params = [];
  const clauses = [];
  if (activeOnly) clauses.push("active = true");
  if (category) {
    params.push(category);
    clauses.push(`category = $${params.length}`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

  const result = await pool.query(
    `SELECT * FROM crm_travel_partner_roster ${where}
     ORDER BY destination_label ASC, name ASC`,
    params,
  );
  return result.rows.map(mapRosterRow);
}

export async function createPartnerRosterEntry(body, actorId = "") {
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };

  const name = String(body.name ?? "").trim();
  if (!name) return { error: "name is required.", status: 400 };

  const category = String(body.category ?? "dmc").trim().toLowerCase();
  if (!CATEGORIES.has(category)) {
    return { error: "Invalid category.", status: 400 };
  }

  const id = randomUUID();
  const destinationLabel = String(body.destinationLabel ?? body.destination ?? "").slice(0, 120);
  const contactName = String(body.contactName ?? "").slice(0, 120);
  const email = String(body.email ?? "").slice(0, 200);
  const phone = String(body.phone ?? "").slice(0, 40);
  const contractStatus = String(body.contractStatus ?? "active").slice(0, 40);
  const notes = String(body.notes ?? "").slice(0, 2000);
  const rating =
    body.rating != null && Number.isFinite(Number(body.rating)) ? Number(body.rating) : null;

  await pool.query(
    `INSERT INTO crm_travel_partner_roster (
       id, name, category, destination_label, contact_name, email, phone,
       contract_status, rating, notes, active
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true)`,
    [id, name.slice(0, 200), category, destinationLabel, contactName, email, phone, contractStatus, rating, notes],
  );

  await writeCrmAudit({
    actorId,
    action: "partner_roster_create",
    entityType: "crm_travel_partner_roster",
    entityId: id,
    after: { name, category, destinationLabel },
  });

  const row = await pool.query(`SELECT * FROM crm_travel_partner_roster WHERE id = $1`, [id]);
  return { partner: mapRosterRow(row.rows[0]) };
}

export async function patchPartnerRosterEntry(id, body, actorId = "") {
  const pool = getPool();
  if (!pool) return { error: "Database required.", status: 503 };

  const fields = [];
  const params = [id];

  if (body.name != null) {
    params.push(String(body.name).slice(0, 200));
    fields.push(`name = $${params.length}`);
  }
  if (body.category != null) {
    const cat = String(body.category).trim().toLowerCase();
    if (!CATEGORIES.has(cat)) return { error: "Invalid category.", status: 400 };
    params.push(cat);
    fields.push(`category = $${params.length}`);
  }
  if (body.destinationLabel != null) {
    params.push(String(body.destinationLabel).slice(0, 120));
    fields.push(`destination_label = $${params.length}`);
  }
  if (body.contactName != null) {
    params.push(String(body.contactName).slice(0, 120));
    fields.push(`contact_name = $${params.length}`);
  }
  if (body.email != null) {
    params.push(String(body.email).slice(0, 200));
    fields.push(`email = $${params.length}`);
  }
  if (body.phone != null) {
    params.push(String(body.phone).slice(0, 40));
    fields.push(`phone = $${params.length}`);
  }
  if (body.contractStatus != null) {
    params.push(String(body.contractStatus).slice(0, 40));
    fields.push(`contract_status = $${params.length}`);
  }
  if (body.rating != null) {
    params.push(Number.isFinite(Number(body.rating)) ? Number(body.rating) : null);
    fields.push(`rating = $${params.length}`);
  }
  if (body.notes != null) {
    params.push(String(body.notes).slice(0, 2000));
    fields.push(`notes = $${params.length}`);
  }
  if (body.active != null) {
    params.push(Boolean(body.active));
    fields.push(`active = $${params.length}`);
  }

  if (!fields.length) return { error: "Nothing to update.", status: 400 };
  fields.push("updated_at = NOW()");

  const result = await pool.query(
    `UPDATE crm_travel_partner_roster SET ${fields.join(", ")} WHERE id = $1 RETURNING *`,
    params,
  );
  if (!result.rows[0]) return { error: "Not found.", status: 404 };

  await writeCrmAudit({
    actorId,
    action: "partner_roster_patch",
    entityType: "crm_travel_partner_roster",
    entityId: id,
  });

  return { partner: mapRosterRow(result.rows[0]) };
}
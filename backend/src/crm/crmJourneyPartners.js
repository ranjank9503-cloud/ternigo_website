import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";
import { getJourneyById } from "./journeys.js";

const DEFAULT_LINES = [
  { category: "flights", partnerName: "Flights consolidator", sortOrder: 0 },
  { category: "dmc", partnerName: "DMC / hotels", sortOrder: 10 },
  { category: "transfers", partnerName: "Transfers & activities", sortOrder: 20 },
];

function mapRow(row) {
  return {
    id: row.id,
    journeyId: row.journey_id ?? row.journeyId,
    dealId: row.deal_id ?? row.dealId ?? null,
    category: row.category,
    partnerName: row.partner_name ?? row.partnerName ?? "",
    amountPaise: row.amount_paise ?? row.amountPaise ?? 0,
    status: row.status ?? "requested",
    voucherReadyAt: row.voucher_ready_at
      ? row.voucher_ready_at.toISOString?.() ?? row.voucher_ready_at
      : row.voucherReadyAt ?? null,
    notes: row.notes ?? "",
    sortOrder: row.sort_order ?? row.sortOrder ?? 0,
    createdAt: row.created_at?.toISOString?.() ?? row.createdAt,
    updatedAt: row.updated_at?.toISOString?.() ?? row.updatedAt,
  };
}

export async function listPartnerLinesForJourney(journeyId) {
  const pool = getPool();
  if (!pool) {
    return DEFAULT_LINES.map((d, i) => ({
      id: `stub-${d.category}`,
      journeyId,
      dealId: null,
      category: d.category,
      partnerName: d.partnerName,
      amountPaise: 0,
      status: "requested",
      voucherReadyAt: null,
      notes: "",
      sortOrder: d.sortOrder ?? i,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
  }

  const result = await pool.query(
    `SELECT * FROM journey_partner_lines WHERE journey_id = $1 ORDER BY sort_order ASC, created_at ASC`,
    [journeyId],
  );
  if (!result.rows.length) {
    await seedDefaultPartnerLines(journeyId);
    const again = await pool.query(
      `SELECT * FROM journey_partner_lines WHERE journey_id = $1 ORDER BY sort_order ASC`,
      [journeyId],
    );
    return again.rows.map(mapRow);
  }
  return result.rows.map(mapRow);
}

async function seedDefaultPartnerLines(journeyId) {
  const pool = getPool();
  if (!pool) return;
  const journey = await getJourneyById(journeyId);
  for (const line of DEFAULT_LINES) {
    const id = randomUUID();
    await pool.query(
      `INSERT INTO journey_partner_lines (
         id, journey_id, deal_id, category, partner_name, sort_order
       ) VALUES ($1,$2,$3,$4,$5,$6)`,
      [id, journeyId, journey?.legacyDealId ?? null, line.category, line.partnerName, line.sortOrder],
    );
  }
}

export async function patchPartnerLine(lineId, patch) {
  const pool = getPool();
  if (!pool) return { error: "Database not configured.", status: 503 };

  const allowedStatus = new Set([
    "requested",
    "confirmed",
    "voucher_ready",
    "cancelled",
  ]);
  const status = patch.status != null ? String(patch.status) : null;
  if (status && !allowedStatus.has(status)) {
    return { error: "Invalid status.", status: 400 };
  }

  const fields = [];
  const params = [lineId];
  if (patch.partnerName != null) {
    params.push(String(patch.partnerName).slice(0, 200));
    fields.push(`partner_name = $${params.length}`);
  }
  if (patch.amountPaise != null) {
    params.push(Math.round(Number(patch.amountPaise)));
    fields.push(`amount_paise = $${params.length}`);
  }
  if (status) {
    params.push(status);
    fields.push(`status = $${params.length}`);
    if (status === "voucher_ready") {
      fields.push(`voucher_ready_at = NOW()`);
    }
  }
  if (patch.notes != null) {
    params.push(String(patch.notes).slice(0, 2000));
    fields.push(`notes = $${params.length}`);
  }
  if (!fields.length) return { error: "Nothing to update.", status: 400 };

  fields.push("updated_at = NOW()");
  const result = await pool.query(
    `UPDATE journey_partner_lines SET ${fields.join(", ")} WHERE id = $1 RETURNING *`,
    params,
  );
  if (!result.rows[0]) return { error: "Not found.", status: 404 };
  return { line: mapRow(result.rows[0]) };
}

/** FM3 directory — aggregate live partner lines across journeys. */
export async function listPartnerDirectory({ category = null, limit = 200 } = {}) {
  const pool = getPool();
  if (!pool) return [];
  const params = [limit];
  let catFilter = "";
  if (category) {
    params.push(category);
    catFilter = ` AND pl.category = $${params.length}`;
  }
  const result = await pool.query(
    `SELECT pl.*, j.journey_number, tr.name AS traveller_name
     FROM journey_partner_lines pl
     JOIN journeys j ON j.id = pl.journey_id
     LEFT JOIN travellers tr ON tr.id = j.traveller_id
     WHERE pl.partner_name <> ''${catFilter}
     ORDER BY pl.updated_at DESC NULLS LAST, pl.created_at DESC
     LIMIT $1`,
    params,
  );
  return result.rows.map((row) => ({
    ...mapRow(row),
    journeyNumber: row.journey_number,
    travellerName: row.traveller_name ?? "",
  }));
}
import { getPool } from "../db.js";

export async function nextJourneyNumber(now = new Date()) {
  const pool = getPool();
  const year = now.getUTCFullYear();
  if (!pool) {
    return `J-${year}-001`;
  }
  const result = await pool.query(
    `INSERT INTO crm_id_sequences (seq_key, seq_year, last_value)
     VALUES ('journey', $1, 1)
     ON CONFLICT (seq_key, seq_year)
     DO UPDATE SET last_value = crm_id_sequences.last_value + 1
     RETURNING last_value`,
    [year],
  );
  const n = Number(result.rows[0]?.last_value ?? 1);
  return `J-${year}-${String(n).padStart(3, "0")}`;
}

/** PRD quote numbers `Q-YYYY-NNN` (Phase 0 sequence; quotes UI in Phase 3). */
export async function nextQuoteNumber(now = new Date()) {
  const pool = getPool();
  const year = now.getUTCFullYear();
  if (!pool) {
    return `Q-${year}-001`;
  }
  const result = await pool.query(
    `INSERT INTO crm_id_sequences (seq_key, seq_year, last_value)
     VALUES ('quote', $1, 1)
     ON CONFLICT (seq_key, seq_year)
     DO UPDATE SET last_value = crm_id_sequences.last_value + 1
     RETURNING last_value`,
    [year],
  );
  const n = Number(result.rows[0]?.last_value ?? 1);
  return `Q-${year}-${String(n).padStart(3, "0")}`;
}

/** India FY (Apr–Mar) start year for a date. */
export function fiscalYearStartYear(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const month = d.getUTCMonth() + 1;
  const year = d.getUTCFullYear();
  return month >= 4 ? year : year - 1;
}

/**
 * FY receipt numbers — design format `RC-0412` (sequential per FY, zero-padded).
 */
export async function nextReceiptNumber(now = new Date()) {
  const fyYear = fiscalYearStartYear(now);
  const pool = getPool();
  if (!pool) {
    return { receiptNumber: "RC-0001", fyYear };
  }
  const result = await pool.query(
    `INSERT INTO crm_id_sequences (seq_key, seq_year, last_value)
     VALUES ('receipt_fy', $1, 1)
     ON CONFLICT (seq_key, seq_year)
     DO UPDATE SET last_value = crm_id_sequences.last_value + 1
     RETURNING last_value`,
    [fyYear],
  );
  const n = Number(result.rows[0]?.last_value ?? 1);
  return { receiptNumber: `RC-${String(n).padStart(4, "0")}`, fyYear };
}

/** On-trip issue ticket numbers — design `ISS-118`. */
export async function nextTripIssueNumber() {
  const pool = getPool();
  if (!pool) {
    return "ISS-001";
  }
  const result = await pool.query(
    `INSERT INTO crm_id_sequences (seq_key, seq_year, last_value)
     VALUES ('trip_issue', 0, 1)
     ON CONFLICT (seq_key, seq_year)
     DO UPDATE SET last_value = crm_id_sequences.last_value + 1
     RETURNING last_value`,
  );
  const n = Number(result.rows[0]?.last_value ?? 1);
  return `ISS-${String(n).padStart(3, "0")}`;
}
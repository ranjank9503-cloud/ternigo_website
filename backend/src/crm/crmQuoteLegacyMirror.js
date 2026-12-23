import { getPool } from "../db.js";
import { mapProposalRowForExport } from "../dealProposals.js";

/** Upsert legacy `deal_proposals` row from a CRM quote version (payments + automations FK). */
export async function mirrorDealProposalFromVersionId(versionId) {
  const pool = getPool();
  if (!pool || !versionId) return null;

  const row = await pool.query(
    `SELECT v.*, q.deal_id
     FROM crm_quote_versions v
     JOIN crm_quotes q ON q.id = v.quote_id
     WHERE v.id = $1`,
    [versionId],
  );
  if (!row.rows[0]) return null;
  const v = row.rows[0];
  const proposalId = v.legacy_proposal_id || v.id;
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO deal_proposals (
       id, deal_id, version, quote_number, title, summary, amount_paise, currency, status,
       booking_id, cost_paise, discount_percent, margin_percent, approval_status, approval_note,
       frozen_at, sent_at, accepted_at, public_token, expires_at, view_count,
       first_viewed_at, last_viewed_at, change_request_at, change_request_note,
       created_at, updated_at
     ) VALUES (
       $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27
     )
     ON CONFLICT (deal_id, version) DO UPDATE SET
       quote_number = EXCLUDED.quote_number,
       title = EXCLUDED.title,
       summary = EXCLUDED.summary,
       amount_paise = EXCLUDED.amount_paise,
       currency = EXCLUDED.currency,
       status = EXCLUDED.status,
       booking_id = EXCLUDED.booking_id,
       cost_paise = EXCLUDED.cost_paise,
       discount_percent = EXCLUDED.discount_percent,
       margin_percent = EXCLUDED.margin_percent,
       approval_status = EXCLUDED.approval_status,
       approval_note = EXCLUDED.approval_note,
       frozen_at = EXCLUDED.frozen_at,
       sent_at = EXCLUDED.sent_at,
       accepted_at = EXCLUDED.accepted_at,
       public_token = EXCLUDED.public_token,
       expires_at = EXCLUDED.expires_at,
       view_count = EXCLUDED.view_count,
       first_viewed_at = EXCLUDED.first_viewed_at,
       last_viewed_at = EXCLUDED.last_viewed_at,
       change_request_at = EXCLUDED.change_request_at,
       change_request_note = EXCLUDED.change_request_note,
       updated_at = EXCLUDED.updated_at`,
    [
      proposalId,
      v.deal_id,
      v.version,
      v.quote_number,
      v.title ?? "",
      v.summary ?? "",
      v.amount_paise,
      v.currency ?? "INR",
      v.status ?? "DRAFT",
      v.booking_id,
      v.cost_paise,
      v.discount_percent,
      v.margin_percent,
      v.approval_status ?? "none",
      v.approval_note ?? "",
      v.frozen_at,
      v.sent_at,
      v.accepted_at,
      v.public_token,
      v.expires_at,
      v.view_count ?? 0,
      v.first_viewed_at,
      v.last_viewed_at,
      v.change_request_at,
      v.change_request_note ?? "",
      v.created_at?.toISOString?.() ?? v.created_at ?? now,
      now,
    ],
  );

  if (!v.legacy_proposal_id) {
    await pool.query(`UPDATE crm_quote_versions SET legacy_proposal_id = $2, updated_at = $3 WHERE id = $1`, [
      versionId,
      proposalId,
      now,
    ]);
  }

  const legacy = await pool.query(`SELECT * FROM deal_proposals WHERE id = $1`, [proposalId]);
  return legacy.rows[0] ? mapProposalRowForExport(legacy.rows[0]) : null;
}
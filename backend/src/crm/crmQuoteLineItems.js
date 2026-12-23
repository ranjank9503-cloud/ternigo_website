import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";
import { normalizePrice } from "../itineraryMeta.js";
import { getBookingById } from "../bookings.js";
import {
  computeQuoteCommercial,
  QUOTE_MARGIN_FLOOR_PCT,
} from "../dealProposals.js";

function activityKey(dayNumber, activity, index) {
  const time = String(activity?.time ?? "").trim();
  const title = String(activity?.title ?? "").trim();
  return `${dayNumber}:${time}:${title}:${index}`;
}

function lineCostPaise(activity) {
  const inclusion = String(activity?.inclusion ?? "included").toLowerCase();
  if (inclusion !== "included") return null;
  const stay = normalizePrice(activity?.stayPrice);
  const price = normalizePrice(activity?.price);
  const inr = stay ?? price;
  if (inr === undefined || !Number.isFinite(inr) || inr <= 0) return null;
  return Math.round(inr * 100);
}

export function mapLineItemRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    quoteVersionId: row.quote_version_id,
    quoteOptionId: row.quote_option_id ?? null,
    bookingId: row.booking_id,
    sortOrder: Number(row.sort_order ?? 0),
    dayNumber: row.day_number != null ? Number(row.day_number) : null,
    activityKey: row.activity_key ?? "",
    label: row.label ?? "",
    costPaise: row.cost_paise != null ? Number(row.cost_paise) : null,
    sellPaise: row.sell_paise != null ? Number(row.sell_paise) : null,
    marginPercent: row.margin_percent != null ? Number(row.margin_percent) : null,
    createdAt: row.created_at?.toISOString?.() ?? row.created_at,
  };
}

/** Rebuild included itinerary activities as line items for one quote option. */
export async function syncLineItemsForQuoteOption(quoteOptionId) {
  const pool = getPool();
  if (!pool || !quoteOptionId) return [];

  const optRow = await pool.query(`SELECT * FROM crm_quote_options WHERE id = $1`, [quoteOptionId]);
  const opt = optRow.rows[0];
  if (!opt) return [];

  const booking = await getBookingById(opt.booking_id);
  const days = Array.isArray(booking?.days) ? booking.days : [];
  const now = new Date().toISOString();

  await pool.query(`DELETE FROM crm_quote_line_items WHERE quote_option_id = $1`, [quoteOptionId]);

  const rows = [];
  let sort = 0;
  for (const day of days) {
    const dayNumber = Number(day.dayNumber) || sort + 1;
    const activities = Array.isArray(day.activities) ? day.activities : [];
    for (let i = 0; i < activities.length; i += 1) {
      const act = activities[i];
      const costPaise = lineCostPaise(act);
      if (costPaise == null) continue;
      const label =
        String(act.title ?? "").trim() ||
        String(act.description ?? "").trim().slice(0, 80) ||
        `Day ${dayNumber}`;
      const id = randomUUID();
      const key = activityKey(dayNumber, act, i);
      await pool.query(
        `INSERT INTO crm_quote_line_items (
           id, quote_version_id, quote_option_id, booking_id, sort_order,
           day_number, activity_key, label, cost_paise, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          id,
          opt.quote_version_id,
          quoteOptionId,
          opt.booking_id,
          sort,
          dayNumber,
          key,
          label,
          costPaise,
          now,
        ],
      );
      rows.push({
        id,
        quoteVersionId: opt.quote_version_id,
        quoteOptionId,
        bookingId: opt.booking_id,
        sortOrder: sort,
        dayNumber,
        activityKey: key,
        label,
        costPaise,
        sellPaise: null,
        marginPercent: null,
        createdAt: now,
      });
      sort += 1;
    }
  }

  return rows;
}

export async function syncLineItemsForQuoteVersion(versionId) {
  const pool = getPool();
  if (!pool || !versionId) return [];
  const opts = await pool.query(
    `SELECT id FROM crm_quote_options WHERE quote_version_id = $1 ORDER BY sort_order ASC`,
    [versionId],
  );
  const all = [];
  for (const row of opts.rows) {
    all.push(...(await syncLineItemsForQuoteOption(row.id)));
  }
  return all;
}

export function marginFromSellCost(sellPaise, costPaise) {
  const sell = Number(sellPaise) || 0;
  const cost = Number(costPaise);
  if (sell <= 0 || !Number.isFinite(cost)) return null;
  return Math.round(((sell - cost) / sell) * 10000) / 100;
}

/** Allocate option sell across costed lines and compute per-line margin. */
export async function allocateLineItemSellsForOption(quoteOptionId, sellPaise) {
  const pool = getPool();
  if (!pool) return { worstMargin: null, lines: [] };

  const lines = await pool.query(
    `SELECT * FROM crm_quote_line_items WHERE quote_option_id = $1 ORDER BY sort_order ASC`,
    [quoteOptionId],
  );
  if (!lines.rows.length) return { worstMargin: null, lines: [] };

  const totalCost = lines.rows.reduce((s, r) => s + (Number(r.cost_paise) || 0), 0);
  const sell = Math.round(Number(sellPaise) || 0);
  let worst = null;

  for (const row of lines.rows) {
    const cost = Number(row.cost_paise) || 0;
    let lineSell = sell;
    if (totalCost > 0 && sell > 0) {
      lineSell = Math.round((sell * cost) / totalCost);
    } else if (lines.rows.length > 1) {
      lineSell = Math.round(sell / lines.rows.length);
    }
    const margin = marginFromSellCost(lineSell, cost);
    if (margin != null && (worst == null || margin < worst)) worst = margin;
    await pool.query(
      `UPDATE crm_quote_line_items SET sell_paise = $2, margin_percent = $3 WHERE id = $1`,
      [row.id, lineSell, margin],
    );
  }

  const refreshed = await pool.query(
    `SELECT * FROM crm_quote_line_items WHERE quote_option_id = $1 ORDER BY sort_order ASC`,
    [quoteOptionId],
  );
  return {
    worstMargin: worst,
    lines: refreshed.rows.map(mapLineItemRow),
  };
}

export async function listLineItemsForVersion(versionId) {
  const pool = getPool();
  if (!pool) return [];
  const result = await pool.query(
    `SELECT * FROM crm_quote_line_items WHERE quote_version_id = $1 ORDER BY sort_order ASC`,
    [versionId],
  );
  return result.rows.map(mapLineItemRow);
}

/**
 * Roll up option + line margins into version commercial fields (Q6).
 * Returns { needsApproval, marginPercent, costPaise, approvalNote }.
 */
export async function rollupQuoteVersionCommercial(versionId) {
  const pool = getPool();
  if (!pool) return null;

  const vRow = await pool.query(`SELECT * FROM crm_quote_versions WHERE id = $1`, [versionId]);
  const version = vRow.rows[0];
  if (!version) return null;

  const opts = await pool.query(
    `SELECT * FROM crm_quote_options WHERE quote_version_id = $1 ORDER BY sort_order ASC`,
    [versionId],
  );

  let totalCost = version.cost_paise != null ? Number(version.cost_paise) : null;
  let worstLineMargin = null;
  let worstOptionMargin = null;
  const lineNotes = [];

  for (const opt of opts.rows) {
    const sell = opt.amount_paise != null ? Number(opt.amount_paise) : Number(version.amount_paise);
    const optCost = opt.cost_paise != null ? Number(opt.cost_paise) : null;
    const { worstMargin } = await allocateLineItemSellsForOption(opt.id, sell);

    let optMargin = marginFromSellCost(sell, optCost);
    if (optMargin == null && optCost != null) {
      optMargin = marginFromSellCost(sell, optCost);
    }
    if (optMargin == null && worstMargin != null) {
      optMargin = worstMargin;
    }

    if (optMargin != null && (worstOptionMargin == null || optMargin < worstOptionMargin)) {
      worstOptionMargin = optMargin;
    }
    if (worstMargin != null && (worstLineMargin == null || worstMargin < worstLineMargin)) {
      worstLineMargin = worstMargin;
    }
    if (worstMargin != null && worstMargin < QUOTE_MARGIN_FLOOR_PCT) {
      lineNotes.push(`Option ${opt.option_code}: line margin ${worstMargin}%`);
    }

    await pool.query(
      `UPDATE crm_quote_options SET margin_percent = $2 WHERE id = $1`,
      [opt.id, optMargin],
    );
  }

  if (totalCost == null && opts.rows.length) {
    totalCost = opts.rows.reduce((s, o) => s + (Number(o.cost_paise) || 0), 0) || null;
  }

  const discount = version.discount_percent != null ? Number(version.discount_percent) : 0;
  const commercial = computeQuoteCommercial({
    amountPaise: version.amount_paise,
    costPaise: totalCost,
    discountPercent: discount,
  });

  let needsApproval = commercial.needsApproval;
  if (worstLineMargin != null && worstLineMargin < QUOTE_MARGIN_FLOOR_PCT) needsApproval = true;
  if (worstOptionMargin != null && worstOptionMargin < QUOTE_MARGIN_FLOOR_PCT) needsApproval = true;

  let approvalNote = "";
  if (needsApproval) {
    const parts = [];
    if (commercial.discountPercent > 10) parts.push(`discount ${commercial.discountPercent}%`);
    if (commercial.marginPercent != null && commercial.marginPercent < QUOTE_MARGIN_FLOOR_PCT) {
      parts.push(`version margin ${commercial.marginPercent}%`);
    }
    if (worstLineMargin != null && worstLineMargin < QUOTE_MARGIN_FLOOR_PCT) {
      parts.push(`line floor ${worstLineMargin}%`);
    }
    if (lineNotes.length) parts.push(lineNotes.slice(0, 2).join("; "));
    approvalNote =
      parts.join(" · ") ||
      `Discount ${commercial.discountPercent}% · margin ${commercial.marginPercent ?? "—"}%`;
  }

  let approvalStatus = "none";
  if (needsApproval) {
    approvalStatus = "pending";
  } else if (version.approval_status === "approved") {
    approvalStatus = "approved";
  } else if (version.approval_status === "rejected") {
    approvalStatus = "rejected";
  }

  await pool.query(
    `UPDATE crm_quote_versions SET
       cost_paise = COALESCE($2, cost_paise),
       margin_percent = $3,
       approval_status = $4,
       approval_note = $5,
       updated_at = NOW()
     WHERE id = $1`,
    [versionId, totalCost, commercial.marginPercent, approvalStatus, approvalNote.slice(0, 2000)],
  );

  return {
    needsApproval,
    marginPercent: commercial.marginPercent,
    costPaise: totalCost,
    approvalStatus,
    approvalNote,
    worstLineMarginPercent: worstLineMargin,
  };
}
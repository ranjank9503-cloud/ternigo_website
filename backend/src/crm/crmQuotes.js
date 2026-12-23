import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";
import { getDealById } from "../deals.js";
import { listItineraryOptionsForDeal } from "../dealItineraryOptions.js";
import { getJourneyByLegacyDealId } from "./journeys.js";
import { getTravellerByLegacyDealId } from "./travellers.js";
import { mirrorDealProposalFromVersionId } from "./crmQuoteLegacyMirror.js";
import {
  listLineItemsForVersion,
  rollupQuoteVersionCommercial,
  syncLineItemsForQuoteVersion,
} from "./crmQuoteLineItems.js";

const OPTION_CODES = ["A", "B", "C"];

async function amountPaiseForBooking(bookingId, fallbackPaise, dealTravelers) {
  const id = String(bookingId ?? "").trim();
  if (!id) return fallbackPaise;
  try {
    const { getBookingById } = await import("../bookings.js");
    const booking = await getBookingById(id);
    if (!booking) return fallbackPaise;
    const meta = booking.itineraryMeta ?? {};
    const estimated = meta.estimatedTotal ?? booking.estimatedTotal;
    if (estimated != null && Number.isFinite(Number(estimated)) && Number(estimated) > 0) {
      return Math.round(Number(estimated) * 100);
    }
    const pkg = meta.packagePrice ?? booking.packagePrice;
    const travelers =
      booking.travelers != null && Number(booking.travelers) > 0
        ? Number(booking.travelers)
        : dealTravelers != null && Number(dealTravelers) > 0
          ? Math.round(Number(dealTravelers))
          : 2;
    if (pkg != null && Number.isFinite(Number(pkg)) && Number(pkg) > 0) {
      return Math.round(Number(pkg) * travelers * 100);
    }
  } catch {
    // ignore
  }
  return fallbackPaise;
}

function mapQuoteRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    dealId: row.deal_id,
    journeyId: row.journey_id ?? null,
    travellerId: row.traveller_id ?? null,
    activeVersionId: row.active_version_id ?? null,
    createdAt: row.created_at?.toISOString?.() ?? row.created_at,
    updatedAt: row.updated_at?.toISOString?.() ?? row.updated_at,
  };
}

export function mapVersionRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    quoteId: row.quote_id,
    legacyProposalId: row.legacy_proposal_id ?? null,
    version: Number(row.version),
    quoteNumber: row.quote_number ?? null,
    title: row.title ?? "",
    summary: row.summary ?? "",
    amountPaise: Number(row.amount_paise),
    currency: row.currency ?? "INR",
    costPaise: row.cost_paise != null ? Number(row.cost_paise) : null,
    discountPercent: row.discount_percent != null ? Number(row.discount_percent) : null,
    marginPercent: row.margin_percent != null ? Number(row.margin_percent) : null,
    approvalStatus: row.approval_status ?? "none",
    approvalNote: row.approval_note ?? "",
    status: row.status ?? "DRAFT",
    frozenAt: row.frozen_at ? row.frozen_at.toISOString() : null,
    sentAt: row.sent_at ? row.sent_at.toISOString() : null,
    acceptedAt: row.accepted_at ? row.accepted_at.toISOString() : null,
    publicToken: row.public_token ?? null,
    expiresAt: row.expires_at ? row.expires_at.toISOString() : null,
    viewCount: row.view_count != null ? Number(row.view_count) : 0,
    firstViewedAt: row.first_viewed_at ? row.first_viewed_at.toISOString() : null,
    lastViewedAt: row.last_viewed_at ? row.last_viewed_at.toISOString() : null,
    changeRequestAt: row.change_request_at ? row.change_request_at.toISOString() : null,
    changeRequestNote: row.change_request_note ?? "",
    bookingId: row.booking_id ?? null,
    createdAt: row.created_at?.toISOString?.() ?? row.created_at,
    updatedAt: row.updated_at?.toISOString?.() ?? row.updated_at,
  };
}

function mapOptionRow(row) {
  return {
    id: row.id,
    quoteVersionId: row.quote_version_id,
    optionCode: row.option_code,
    dealItineraryOptionId: row.deal_itinerary_option_id ?? null,
    bookingId: row.booking_id,
    label: row.label ?? "",
    packageLabel: row.package_label ?? "",
    itineraryDayCount:
      row.itinerary_day_count != null ? Number(row.itinerary_day_count) : null,
    amountPaise: row.amount_paise != null ? Number(row.amount_paise) : null,
    costPaise: row.cost_paise != null ? Number(row.cost_paise) : null,
    marginPercent: row.margin_percent != null ? Number(row.margin_percent) : null,
    sortOrder: Number(row.sort_order ?? 0),
    isRecommended: Boolean(row.is_recommended),
    createdAt: row.created_at?.toISOString?.() ?? row.created_at,
  };
}

export async function ensureCrmQuoteForDeal(dealId) {
  const pool = getPool();
  if (!pool) return null;

  const existing = await pool.query(`SELECT * FROM crm_quotes WHERE deal_id = $1`, [dealId]);
  if (existing.rows[0]) return mapQuoteRow(existing.rows[0]);

  const deal = await getDealById(dealId);
  if (!deal) return null;

  const [journey, traveller] = await Promise.all([
    getJourneyByLegacyDealId(dealId),
    getTravellerByLegacyDealId(dealId),
  ]);

  const id = randomUUID();
  const now = new Date().toISOString();
  const inserted = await pool.query(
    `INSERT INTO crm_quotes (id, deal_id, journey_id, traveller_id, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $5)
     ON CONFLICT (deal_id) DO UPDATE SET updated_at = EXCLUDED.updated_at
     RETURNING *`,
    [id, dealId, journey?.id ?? null, traveller?.id ?? null, now],
  );
  return mapQuoteRow(inserted.rows[0]);
}

function proposalToVersionFields(proposal) {
  return {
    legacyProposalId: proposal.id,
    version: proposal.version,
    quoteNumber: proposal.quoteNumber ?? null,
    title: proposal.title ?? "",
    summary: proposal.summary ?? "",
    amountPaise: proposal.amountPaise,
    currency: proposal.currency ?? "INR",
    costPaise: proposal.costPaise ?? null,
    discountPercent: proposal.discountPercent ?? null,
    marginPercent: proposal.marginPercent ?? null,
    approvalStatus: proposal.approvalStatus ?? "none",
    approvalNote: proposal.approvalNote ?? "",
    status: proposal.status ?? "DRAFT",
    frozenAt: proposal.frozenAt ?? null,
    sentAt: proposal.sentAt ?? null,
    acceptedAt: proposal.acceptedAt ?? null,
    publicToken: proposal.publicToken ?? null,
    expiresAt: proposal.expiresAt ?? null,
    viewCount: proposal.viewCount ?? 0,
    firstViewedAt: proposal.firstViewedAt ?? null,
    lastViewedAt: proposal.lastViewedAt ?? null,
    changeRequestAt: proposal.changeRequestAt ?? null,
    changeRequestNote: proposal.changeRequestNote ?? "",
    bookingId: proposal.bookingId ?? null,
  };
}

async function upsertQuoteVersion(quoteId, proposal) {
  const pool = getPool();
  if (!pool) return null;

  const f = proposalToVersionFields(proposal);
  const now = new Date().toISOString();

  const byProposal = await pool.query(
    `SELECT * FROM crm_quote_versions WHERE legacy_proposal_id = $1`,
    [proposal.id],
  );
  if (byProposal.rows[0]) {
    const versionId = byProposal.rows[0].id;
    await pool.query(
      `UPDATE crm_quote_versions SET
         quote_number = $2, title = $3, summary = $4, amount_paise = $5, currency = $6,
         cost_paise = $7, discount_percent = $8, margin_percent = $9, approval_status = $10,
         approval_note = $11, status = $12, frozen_at = $13, sent_at = $14, accepted_at = $15,
         public_token = $16, expires_at = $17, view_count = $18, first_viewed_at = $19,
         last_viewed_at = $20, change_request_at = $21, change_request_note = $22, booking_id = $23,
         updated_at = $24
       WHERE id = $1`,
      [
        versionId,
        f.quoteNumber,
        f.title,
        f.summary,
        f.amountPaise,
        f.currency,
        f.costPaise,
        f.discountPercent,
        f.marginPercent,
        f.approvalStatus,
        f.approvalNote,
        f.status,
        f.frozenAt,
        f.sentAt,
        f.acceptedAt,
        f.publicToken,
        f.expiresAt,
        f.viewCount,
        f.firstViewedAt,
        f.lastViewedAt,
        f.changeRequestAt,
        f.changeRequestNote,
        f.bookingId,
        now,
      ],
    );
    const row = await pool.query(`SELECT * FROM crm_quote_versions WHERE id = $1`, [versionId]);
    return mapVersionRow(row.rows[0]);
  }

  const versionId = randomUUID();
  await pool.query(
    `INSERT INTO crm_quote_versions (
       id, quote_id, legacy_proposal_id, version, quote_number, title, summary,
       amount_paise, currency, cost_paise, discount_percent, margin_percent,
       approval_status, approval_note, status, frozen_at, sent_at, accepted_at,
       public_token, expires_at, view_count, first_viewed_at, last_viewed_at,
       change_request_at, change_request_note, booking_id, created_at, updated_at
     ) VALUES (
       $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$27
     )`,
    [
      versionId,
      quoteId,
      f.legacyProposalId,
      f.version,
      f.quoteNumber,
      f.title,
      f.summary,
      f.amountPaise,
      f.currency,
      f.costPaise,
      f.discountPercent,
      f.marginPercent,
      f.approvalStatus,
      f.approvalNote,
      f.status,
      f.frozenAt,
      f.sentAt,
      f.acceptedAt,
      f.publicToken,
      f.expiresAt,
      f.viewCount,
      f.firstViewedAt,
      f.lastViewedAt,
      f.changeRequestAt,
      f.changeRequestNote,
      f.bookingId,
      now,
    ],
  );
  const row = await pool.query(`SELECT * FROM crm_quote_versions WHERE id = $1`, [versionId]);
  return mapVersionRow(row.rows[0]);
}

export async function replaceQuoteOptionsForVersion(versionId, dealId, versionAmountPaise) {
  const pool = getPool();
  if (!pool) return [];

  const deal = await getDealById(dealId);
  const dealTravelers = deal?.travelers ?? null;

  const itineraryOptions = (await listItineraryOptionsForDeal(dealId)).filter(
    (o) => o.status !== "ARCHIVED",
  );
  itineraryOptions.sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label));

  await pool.query(`DELETE FROM crm_quote_options WHERE quote_version_id = $1`, [versionId]);

  const sliced = itineraryOptions.slice(0, OPTION_CODES.length);
  const now = new Date().toISOString();
  const inserted = [];

  for (let i = 0; i < sliced.length; i += 1) {
    const opt = sliced[i];
    const code = OPTION_CODES[i];
    const id = randomUUID();
    const isRecommended = Boolean(opt.isPrimary) || i === 0;
    const optionAmountPaise = await amountPaiseForBooking(
      opt.bookingId,
      versionAmountPaise,
      dealTravelers,
    );
    await pool.query(
      `INSERT INTO crm_quote_options (
         id, quote_version_id, option_code, deal_itinerary_option_id, booking_id,
         label, package_label, itinerary_day_count, amount_paise, sort_order, is_recommended, created_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        id,
        versionId,
        code,
        opt.id,
        opt.bookingId,
        opt.label || opt.packageLabel || `Option ${code}`,
        opt.packageLabel ?? "",
        opt.itineraryDayCount,
        optionAmountPaise,
        opt.sortOrder ?? i,
        isRecommended,
        now,
      ],
    );
    inserted.push({
      id,
      quoteVersionId: versionId,
      optionCode: code,
      dealItineraryOptionId: opt.id,
      bookingId: opt.bookingId,
      label: opt.label || opt.packageLabel || `Option ${code}`,
      packageLabel: opt.packageLabel ?? "",
      itineraryDayCount: opt.itineraryDayCount,
      amountPaise: optionAmountPaise,
      costPaise: null,
      sortOrder: opt.sortOrder ?? i,
      isRecommended,
      createdAt: now,
    });
  }

  return inserted;
}

export async function refreshActiveVersionPointer(quoteId) {
  const pool = getPool();
  if (!pool) return;

  const sent = await pool.query(
    `SELECT id FROM crm_quote_versions
     WHERE quote_id = $1 AND status = 'SENT'
     ORDER BY version DESC LIMIT 1`,
    [quoteId],
  );
  if (sent.rows[0]) {
    await pool.query(`UPDATE crm_quotes SET active_version_id = $2, updated_at = NOW() WHERE id = $1`, [
      quoteId,
      sent.rows[0].id,
    ]);
    return;
  }

  const draft = await pool.query(
    `SELECT id FROM crm_quote_versions
     WHERE quote_id = $1 AND status = 'DRAFT'
     ORDER BY version DESC LIMIT 1`,
    [quoteId],
  );
  const activeId = draft.rows[0]?.id ?? null;
  await pool.query(`UPDATE crm_quotes SET active_version_id = $2, updated_at = NOW() WHERE id = $1`, [
    quoteId,
    activeId,
  ]);
}

export async function syncCrmQuoteFromProposalId(proposalId) {
  const pool = getPool();
  if (!pool || !proposalId) return null;
  const row = await pool.query(`SELECT * FROM deal_proposals WHERE id = $1`, [proposalId]);
  if (!row.rows[0]) return null;
  const { mapProposalRowForExport } = await import("../dealProposals.js");
  return syncCrmQuoteFromProposal(mapProposalRowForExport(row.rows[0]));
}

/** Keep `crm_quotes` in sync with a `deal_proposals` row (Postgres only). */
export async function syncCrmQuoteFromProposal(proposal) {
  if (!proposal?.dealId) return null;
  const pool = getPool();
  if (!pool) return null;

  const quote = await ensureCrmQuoteForDeal(proposal.dealId);
  if (!quote) return null;

  const version = await upsertQuoteVersion(quote.id, proposal);
  if (!version) return null;

  const options = await replaceQuoteOptionsForVersion(
    version.id,
    proposal.dealId,
    version.amountPaise,
  );
  await refreshActiveVersionPointer(quote.id);

  const refreshed = await pool.query(`SELECT * FROM crm_quotes WHERE id = $1`, [quote.id]);
  return {
    quote: mapQuoteRow(refreshed.rows[0]),
    version,
    options,
  };
}

export async function refreshCrmQuoteDraftForDeal(dealId) {
  const { listProposalsForDeal } = await import("../dealProposals.js");
  const proposals = await listProposalsForDeal(dealId);
  if (!proposals.length) return null;
  const draft = proposals.find((p) => p.status === "DRAFT") ?? proposals[0];
  return syncCrmQuoteFromProposal(draft);
}

export async function backfillCrmQuotesForDeal(dealId) {
  const pool = getPool();
  if (!pool) return null;

  const { listLegacyDealProposalsForDeal } = await import("../dealProposals.js");
  const proposals = await listLegacyDealProposalsForDeal(dealId);
  if (!proposals.length) return null;

  let last = null;
  for (const p of proposals.sort((a, b) => a.version - b.version)) {
    last = await syncCrmQuoteFromProposal(p);
  }
  return last;
}

export async function getCrmQuoteBundleForDeal(dealId) {
  const pool = getPool();
  if (!pool) return null;

  const quoteRow = await pool.query(`SELECT * FROM crm_quotes WHERE deal_id = $1`, [dealId]);
  if (!quoteRow.rows[0]) return null;

  const quote = mapQuoteRow(quoteRow.rows[0]);
  const versionsResult = await pool.query(
    `SELECT * FROM crm_quote_versions WHERE quote_id = $1 ORDER BY version DESC`,
    [quote.id],
  );
  const versions = versionsResult.rows.map(mapVersionRow);

  const versionIds = versions.map((v) => v.id);
  let options = [];
  if (versionIds.length) {
    const optResult = await pool.query(
      `SELECT * FROM crm_quote_options
       WHERE quote_version_id = ANY($1::uuid[])
       ORDER BY quote_version_id, sort_order ASC`,
      [versionIds],
    );
    options = optResult.rows.map(mapOptionRow);
  }

  const optionsByVersionId = {};
  for (const opt of options) {
    if (!optionsByVersionId[opt.quoteVersionId]) optionsByVersionId[opt.quoteVersionId] = [];
    optionsByVersionId[opt.quoteVersionId].push(opt);
  }

  const activeVersion =
    versions.find((v) => v.id === quote.activeVersionId) ??
    versions.find((v) => v.status === "SENT") ??
    versions.find((v) => v.status === "DRAFT") ??
    versions[0] ??
    null;

  const lineItemsByVersionId = {};
  for (const v of versions) {
    lineItemsByVersionId[v.id] = await listLineItemsForVersion(v.id);
  }

  const activeLineItems = activeVersion ? lineItemsByVersionId[activeVersion.id] ?? [] : [];
  const worstLineMargin =
    activeLineItems.reduce((min, line) => {
      if (line.marginPercent == null) return min;
      if (min == null || line.marginPercent < min) return line.marginPercent;
      return min;
    }, null) ?? null;

  return {
    quote,
    versions,
    optionsByVersionId,
    lineItemsByVersionId,
    activeVersion,
    activeOptions: activeVersion ? optionsByVersionId[activeVersion.id] ?? [] : [],
    activeLineItems,
    worstLineMarginPercent: worstLineMargin,
  };
}

export async function listCrmQuoteOptionsForPublicToken(token) {
  const version = await findQuoteVersionByPublicToken(token);
  if (!version?.id) return [];
  const pool = getPool();
  if (!pool) return [];
  const result = await pool.query(
    `SELECT * FROM crm_quote_options WHERE quote_version_id = $1 ORDER BY sort_order ASC`,
    [version.id],
  );
  return result.rows.map(mapOptionRow);
}

export async function patchCrmQuoteOptionAmounts(dealId, body = {}) {
  const pool = getPool();
  if (!pool) {
    return { error: "CRM quotes require Postgres.", status: 503 };
  }

  const raw = Array.isArray(body.options) ? body.options : [];
  if (!raw.length) {
    return { error: "options array is required.", status: 400 };
  }

  const bundle = await getCrmQuoteBundleForDeal(dealId);
  const version = bundle?.activeVersion;
  if (!version) return { error: "No active quote version.", status: 404 };
  if (version.status !== "DRAFT") {
    return { error: "Only draft quote versions can be edited.", status: 400 };
  }

  const allowed = new Set((bundle.activeOptions ?? []).map((o) => o.id));

  for (const patch of raw) {
    const id = String(patch.id ?? "").trim();
    if (!id || !allowed.has(id)) continue;
    const amountPaise =
      patch.amountPaise != null && Number.isFinite(Number(patch.amountPaise))
        ? Math.round(Number(patch.amountPaise))
        : null;
    const costPaise =
      patch.costPaise != null && Number.isFinite(Number(patch.costPaise))
        ? Math.round(Number(patch.costPaise))
        : null;
    if (amountPaise === null && costPaise === null) continue;
    const sets = [];
    const params = [id, version.id];
    let i = 3;
    if (amountPaise !== null) {
      sets.push(`amount_paise = $${i}`);
      params.push(amountPaise);
      i += 1;
    }
    if (costPaise !== null) {
      sets.push(`cost_paise = $${i}`);
      params.push(costPaise);
      i += 1;
    }
    await pool.query(
      `UPDATE crm_quote_options SET ${sets.join(", ")}
       WHERE id = $1 AND quote_version_id = $2`,
      params,
    );
  }

  await syncLineItemsForQuoteVersion(version.id);
  await rollupQuoteVersionCommercial(version.id);
  await mirrorDealProposalFromVersionId(version.id);

  return { bundle: await getCrmQuoteBundleForDeal(dealId) };
}

export async function findQuoteVersionByPublicToken(token) {
  const trimmed = String(token ?? "").trim();
  if (!trimmed) return null;
  const pool = getPool();
  if (!pool) return null;

  const result = await pool.query(
    `SELECT v.*, q.deal_id
     FROM crm_quote_versions v
     JOIN crm_quotes q ON q.id = v.quote_id
     WHERE v.public_token = $1`,
    [trimmed],
  );
  if (!result.rows[0]) return null;
  const row = result.rows[0];
  return {
    ...mapVersionRow(row),
    dealId: row.deal_id,
  };
}
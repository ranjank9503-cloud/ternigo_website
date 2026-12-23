import { randomUUID } from "node:crypto";
import { newPublicQuoteToken, quoteExpiresAtFromSend, publicQuoteUrl } from "./quoteLinkUtils.js";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { getDealById } from "./deals.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const proposalsFile = join(dataDir, "deal-proposals.json");

const PROPOSAL_STATUSES = ["DRAFT", "SENT", "ACCEPTED", "REJECTED", "SUPERSEDED"];

async function syncCrmQuoteMirror(proposal) {
  if (!proposal) return;
  try {
    const { syncCrmQuoteFromProposal } = await import("./crm/crmQuotes.js");
    await syncCrmQuoteFromProposal(proposal);
  } catch (err) {
    console.error("crm quote sync error", err);
  }
}

export const QUOTE_DISCOUNT_LIMIT_PCT = 10;
export const QUOTE_MARGIN_FLOOR_PCT = 8;

export function computeQuoteCommercial({ amountPaise, costPaise, discountPercent }) {
  const sell = Number(amountPaise) || 0;
  const cost = costPaise != null ? Number(costPaise) : null;
  let discount = discountPercent != null ? Number(discountPercent) : 0;
  if (!Number.isFinite(discount) || discount < 0) discount = 0;

  let margin =
    sell > 0 && cost != null && Number.isFinite(cost)
      ? ((sell - cost) / sell) * 100
      : null;

  const needsApproval =
    discount > QUOTE_DISCOUNT_LIMIT_PCT ||
    (margin != null && margin < QUOTE_MARGIN_FLOOR_PCT);

  return {
    discountPercent: discount,
    marginPercent: margin != null ? Math.round(margin * 100) / 100 : null,
    needsApproval,
  };
}

function loadJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf8"));
}

function saveJson(path, data) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2));
}

export function mapProposalRowForExport(row) {
  return {
    id: row.id,
    dealId: row.deal_id ?? row.dealId,
    version: row.version,
    title: row.title ?? "",
    summary: row.summary ?? "",
    amountPaise: row.amount_paise ?? row.amountPaise,
    currency: row.currency ?? "INR",
    status: row.status,
    bookingId: row.booking_id ?? row.bookingId ?? null,
    sentAt: row.sent_at ? row.sent_at.toISOString() : row.sentAt ?? null,
    acceptedAt: row.accepted_at ? row.accepted_at.toISOString() : row.acceptedAt ?? null,
    quoteNumber: row.quote_number ?? row.quoteNumber ?? null,
    costPaise: row.cost_paise != null ? Number(row.cost_paise) : row.costPaise ?? null,
    discountPercent:
      row.discount_percent != null ? Number(row.discount_percent) : row.discountPercent ?? null,
    marginPercent:
      row.margin_percent != null ? Number(row.margin_percent) : row.marginPercent ?? null,
    approvalStatus: row.approval_status ?? row.approvalStatus ?? "none",
    approvalNote: row.approval_note ?? row.approvalNote ?? "",
    frozenAt: row.frozen_at ? row.frozen_at.toISOString() : row.frozenAt ?? null,
    publicToken: row.public_token ?? row.publicToken ?? null,
    expiresAt: row.expires_at ? row.expires_at.toISOString() : row.expiresAt ?? null,
    viewCount: row.view_count != null ? Number(row.view_count) : row.viewCount ?? 0,
    firstViewedAt: row.first_viewed_at
      ? row.first_viewed_at.toISOString?.() ?? row.first_viewed_at
      : row.firstViewedAt ?? null,
    lastViewedAt: row.last_viewed_at
      ? row.last_viewed_at.toISOString?.() ?? row.last_viewed_at
      : row.lastViewedAt ?? null,
    changeRequestAt: row.change_request_at
      ? row.change_request_at.toISOString?.() ?? row.change_request_at
      : row.changeRequestAt ?? null,
    changeRequestNote: row.change_request_note ?? row.changeRequestNote ?? "",
    createdAt: row.created_at.toISOString?.() ?? row.createdAt,
    updatedAt: row.updated_at.toISOString?.() ?? row.updatedAt,
  };
}

function mapProposalRow(row) {
  return mapProposalRowForExport(row);
}

/** Legacy `deal_proposals` rows only — no CRM quote mirror/backfill (safe for backfill re-entry). */
export async function listLegacyDealProposalsForDeal(dealId) {
  const pool = getPool();
  if (!pool) {
    return loadJson(proposalsFile, [])
      .filter((p) => p.dealId === dealId)
      .sort((a, b) => b.version - a.version)
      .map((p) => mapProposalRow(p));
  }
  const result = await pool.query(
    `SELECT * FROM deal_proposals WHERE deal_id = $1 ORDER BY version DESC`,
    [dealId],
  );
  return result.rows.map(mapProposalRow);
}

export async function listProposalsForDeal(dealId) {
  const pool = getPool();
  if (!pool) {
    return listLegacyDealProposalsForDeal(dealId);
  }
  const {
    ensureCrmQuotesBackfilledForDeal,
    listQuoteVersionsAsProposals,
  } = await import("./crm/crmQuoteWrites.js");
  await ensureCrmQuotesBackfilledForDeal(dealId);
  const fromCrm = await listQuoteVersionsAsProposals(dealId);
  if (fromCrm?.length) return fromCrm;
  return listLegacyDealProposalsForDeal(dealId);
}

async function nextProposalVersion(dealId, pool) {
  if (!pool) {
    const all = loadJson(proposalsFile, []);
    const max = all.filter((p) => p.dealId === dealId).reduce((m, p) => Math.max(m, p.version || 0), 0);
    return max + 1;
  }
  const result = await pool.query(
    `SELECT COALESCE(MAX(version), 0) + 1 AS v FROM deal_proposals WHERE deal_id = $1`,
    [dealId],
  );
  return Number(result.rows[0]?.v ?? 1);
}

export async function createDealProposal(dealId, body) {
  const pool = getPool();
  if (pool) {
    const { createCrmQuoteVersion } = await import("./crm/crmQuoteWrites.js");
    return createCrmQuoteVersion(dealId, body);
  }

  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const title = String(body.title ?? `Proposal for ${deal.destinationLabel || "trip"}`).trim();
  const summary = String(body.summary ?? "").trim();
  let amountPaise;
  if (body.amountPaise != null && body.amountPaise !== "") {
    amountPaise = Math.round(Number(body.amountPaise));
  } else if (body.amountInr != null && body.amountInr !== "") {
    amountPaise = Math.round(Number(body.amountInr) * 100);
  }
  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    return { error: "amountPaise (min 100) or amountInr is required.", status: 400 };
  }

  const id = randomUUID();
  const now = new Date().toISOString();
  const version = await nextProposalVersion(dealId, null);
  const { nextQuoteNumber } = await import("./crm/crmSequences.js");
  const quoteNumber = await nextQuoteNumber();
  const proposal = {
    id,
    dealId,
    version,
    quoteNumber,
    title,
    summary,
    amountPaise,
    currency: String(body.currency ?? "INR").trim() || "INR",
    status: "DRAFT",
    bookingId: body.bookingId ? String(body.bookingId) : deal.bookingId,
    costPaise: null,
    discountPercent: 0,
    marginPercent: null,
    approvalStatus: "none",
    approvalNote: "",
    frozenAt: null,
    sentAt: null,
    acceptedAt: null,
    publicToken: null,
    expiresAt: null,
    viewCount: 0,
    firstViewedAt: null,
    lastViewedAt: null,
    changeRequestAt: null,
    changeRequestNote: "",
    createdAt: now,
    updatedAt: now,
  };

  const all = loadJson(proposalsFile, []);
  all.push(proposal);
  saveJson(proposalsFile, all);
  const created = mapProposalRow(proposal);
  await syncCrmQuoteMirror(created);
  return { proposal: created };
}

/** Q4 — clone the sent quote that received a traveller change request into a new draft version. */
export async function createDealProposalRevision(dealId, body = {}) {
  const pool = getPool();
  if (pool) {
    const { createCrmQuoteRevision } = await import("./crm/crmQuoteWrites.js");
    return createCrmQuoteRevision(dealId, body);
  }

  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const proposals = await listProposalsForDeal(dealId);
  const existingDraft = proposals.find((p) => p.status === "DRAFT");
  if (existingDraft && !body.forceNew) {
    const { getDealDetail } = await import("./deals.js");
    return {
      proposal: existingDraft,
      sourceProposalId: null,
      detailNote: "existing_draft",
      detail: await getDealDetail(dealId),
    };
  }

  const source =
    proposals
      .filter((p) => p.status === "SENT" && (p.changeRequestAt || p.changeRequestNote))
      .sort((a, b) => (b.version ?? 0) - (a.version ?? 0))[0] ??
    proposals.filter((p) => p.status === "SENT").sort((a, b) => b.version - a.version)[0] ??
    null;

  if (!source) {
    return {
      error: "No sent quote to revise. Send a quote first, or wait for a traveller change request.",
      status: 400,
    };
  }

  const feedback = String(source.changeRequestNote ?? "").trim();
  const revisionSummary =
    String(body.summary ?? "").trim() ||
    (feedback
      ? `Revised per traveller feedback: ${feedback.slice(0, 500)}`
      : `Revision after ${source.quoteNumber ?? `v${source.version}`}`);

  const commercial = computeQuoteCommercial({
    amountPaise: source.amountPaise,
    costPaise: source.costPaise,
    discountPercent: source.discountPercent ?? 0,
  });

  const created = await createDealProposal(dealId, {
    title: String(body.title ?? source.title).trim() || source.title,
    summary: revisionSummary,
    amountPaise: source.amountPaise,
    bookingId: source.bookingId,
  });

  if (created.error) return created;

  const approvalStatus = commercial.needsApproval ? "pending" : "none";
  const updated = await patchProposalRecord(null, created.proposal.id, {
    costPaise: source.costPaise,
    discountPercent: commercial.discountPercent,
    marginPercent: commercial.marginPercent,
    approvalStatus,
    approvalNote: commercial.needsApproval
      ? `Discount ${commercial.discountPercent}% · margin ${commercial.marginPercent ?? "—"}%`
      : "",
  });

  if (deal.status === "REVISION_REQUESTED") {
    const { transitionDeal } = await import("./deals.js");
    await transitionDeal(dealId, {
      toStatus: "QUOTE_IN_PROGRESS",
      nextFollowUpAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
      message: `Quote revision draft ${updated?.quoteNumber ?? `v${updated?.version}`} started from traveller feedback.`,
    });
  }

  const { getDealDetail } = await import("./deals.js");
  return {
    proposal: updated ?? created.proposal,
    sourceProposalId: source.id,
    detail: await getDealDetail(dealId),
  };
}

export async function patchDealProposalFields(proposalId, patch) {
  const pool = getPool();
  if (pool) {
    const { patchCrmQuotePublicFields } = await import("./crm/crmQuoteWrites.js");
    const updated = await patchCrmQuotePublicFields(proposalId, patch);
    return updated;
  }
  return patchProposalRecord(pool, proposalId, patch);
}

async function patchProposalRecord(pool, proposalId, patch) {
  const now = new Date().toISOString();
  if (!pool) {
    const all = loadJson(proposalsFile, []);
    const idx = all.findIndex((p) => p.id === proposalId);
    if (idx < 0) return null;
    all[idx] = { ...all[idx], ...patch, updatedAt: now };
    saveJson(proposalsFile, all);
    const updated = mapProposalRow(all[idx]);
    await syncCrmQuoteMirror(updated);
    return updated;
  }

  const fieldMap = {
    status: "status",
    sentAt: "sent_at",
    acceptedAt: "accepted_at",
    costPaise: "cost_paise",
    discountPercent: "discount_percent",
    marginPercent: "margin_percent",
    approvalStatus: "approval_status",
    approvalNote: "approval_note",
    frozenAt: "frozen_at",
    amountPaise: "amount_paise",
    publicToken: "public_token",
    expiresAt: "expires_at",
    viewCount: "view_count",
    firstViewedAt: "first_viewed_at",
    lastViewedAt: "last_viewed_at",
    changeRequestAt: "change_request_at",
    changeRequestNote: "change_request_note",
    bookingId: "booking_id",
  };

  const sets = ["updated_at = $2"];
  const params = [proposalId, now];
  let i = 3;
  for (const [key, col] of Object.entries(fieldMap)) {
    if (patch[key] !== undefined) {
      sets.push(`${col} = $${i}`);
      params.push(patch[key]);
      i += 1;
    }
  }
  await pool.query(`UPDATE deal_proposals SET ${sets.join(", ")} WHERE id = $1`, params);
  const row = await pool.query(`SELECT * FROM deal_proposals WHERE id = $1`, [proposalId]);
  const updated = row.rows[0] ? mapProposalRow(row.rows[0]) : null;
  await syncCrmQuoteMirror(updated);
  return updated;
}

async function updateProposalStatus(pool, proposalId, patch) {
  return patchProposalRecord(pool, proposalId, patch);
}

export async function patchDealProposalCommercial(dealId, proposalId, body) {
  const pool = getPool();
  if (pool) {
    const { patchCrmQuoteVersionCommercial } = await import("./crm/crmQuoteWrites.js");
    return patchCrmQuoteVersionCommercial(dealId, proposalId, body);
  }

  const proposals = await listProposalsForDeal(dealId);
  const proposal = proposals.find((p) => p.id === proposalId);
  if (!proposal) return { error: "Proposal not found.", status: 404 };
  if (proposal.frozenAt || proposal.status !== "DRAFT") {
    return { error: "Only draft proposals can be edited.", status: 400 };
  }

  let amountPaise = proposal.amountPaise;
  if (body.amountPaise != null && body.amountPaise !== "") {
    amountPaise = Math.round(Number(body.amountPaise));
  } else if (body.amountInr != null && body.amountInr !== "") {
    amountPaise = Math.round(Number(body.amountInr) * 100);
  }

  let costPaise = proposal.costPaise;
  if (body.costPaise != null && body.costPaise !== "") {
    costPaise = Math.round(Number(body.costPaise));
  } else if (body.costInr != null && body.costInr !== "") {
    costPaise = Math.round(Number(body.costInr) * 100);
  }

  const commercial = computeQuoteCommercial({
    amountPaise,
    costPaise,
    discountPercent: body.discountPercent ?? proposal.discountPercent ?? 0,
  });

  const approvalStatus = commercial.needsApproval ? "pending" : "none";

  const wasPending = proposal.approvalStatus === "pending";
  const updated = await patchProposalRecord(null, proposalId, {
    amountPaise,
    costPaise,
    discountPercent: commercial.discountPercent,
    marginPercent: commercial.marginPercent,
    approvalStatus,
    approvalNote: commercial.needsApproval
      ? `Discount ${commercial.discountPercent}% · margin ${commercial.marginPercent ?? "—"}%`
      : "",
  });

  if (commercial.needsApproval && approvalStatus === "pending" && !wasPending) {
    void (async () => {
      try {
        const { getTravellerByLegacyDealId } = await import("./crm/travellers.js");
        const { runAutomation } = await import("./crm/crmAutomationEngine.js");
        const traveller = await getTravellerByLegacyDealId(dealId);
        await runAutomation("C4", {
          triggerKind: "event",
          idempotencyKey: `C4:proposal-pending:${proposalId}`,
          ctx: { dealId, proposalId, traveller, needsApproval: true },
        });
      } catch (err) {
        console.error("C4 quote approval automation error", err);
      }
    })();
  }

  return { proposal: updated };
}

export async function listPendingQuoteApprovals() {
  const pool = getPool();
  if (!pool) {
    return loadJson(proposalsFile, [])
      .filter((p) => p.approvalStatus === "pending")
      .map((p) => mapProposalRow(p));
  }
  const { listPendingCrmQuoteApprovals } = await import("./crm/crmQuoteWrites.js");
  const fromCrm = await listPendingCrmQuoteApprovals();
  if (fromCrm.length) return fromCrm;
  const result = await pool.query(
    `SELECT p.*, d.contact_name, d.destination_label, d.deal_number, d.assigned_to
     FROM deal_proposals p
     JOIN deals d ON d.id = p.deal_id
     WHERE p.approval_status = 'pending'
     ORDER BY p.updated_at DESC`,
  );
  return result.rows.map((row) => ({
    ...mapProposalRow(row),
    contactName: row.contact_name,
    destinationLabel: row.destination_label,
    dealNumber: row.deal_number,
    assignedTo: row.assigned_to,
  }));
}

export async function resolveQuoteApproval(proposalId, body, actorId) {
  const decision = String(body.decision ?? "").trim();
  if (!["approve", "reject"].includes(decision)) {
    return { error: "decision must be approve or reject.", status: 400 };
  }
  const pool = getPool();
  if (pool) {
    const { resolveCrmQuoteApproval } = await import("./crm/crmQuoteWrites.js");
    return resolveCrmQuoteApproval(proposalId, body, actorId);
  }
  const all = loadJson(proposalsFile, []);
  const idx = all.findIndex((p) => p.id === proposalId);
  if (idx < 0) return { error: "Proposal not found.", status: 404 };
  if (all[idx].approvalStatus !== "pending") {
    return { error: "Proposal is not pending approval.", status: 400 };
  }
  all[idx].approvalStatus = decision === "approve" ? "approved" : "rejected";
  all[idx].approvalNote = String(body.note ?? all[idx].approvalNote ?? "").trim();
  all[idx].updatedAt = new Date().toISOString();
  saveJson(proposalsFile, all);
  const proposal = mapProposalRow(all[idx]);
  void actorId;
  return { proposal };
}

export async function sendDealProposal(dealId, proposalId) {
  const pool = getPool();
  if (pool) {
    const { sendCrmQuoteVersion } = await import("./crm/crmQuoteWrites.js");
    return sendCrmQuoteVersion(dealId, proposalId);
  }

  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };
  const proposals = await listProposalsForDeal(dealId);
  const proposal = proposals.find((p) => p.id === proposalId);
  if (!proposal) return { error: "Proposal not found.", status: 404 };
  if (proposal.status !== "DRAFT") {
    return { error: "Only draft proposals can be sent.", status: 400 };
  }
  if (proposal.approvalStatus === "pending") {
    return { error: "Quote needs Team Lead approval before send (Q6).", status: 403 };
  }
  if (proposal.approvalStatus === "rejected") {
    return { error: "Quote approval was rejected — revise commercial terms.", status: 400 };
  }

  const now = new Date().toISOString();
  const publicToken = newPublicQuoteToken();
  const expiresAt = quoteExpiresAtFromSend(now);
  for (const p of proposals) {
    if (p.status === "SENT" && p.id !== proposalId) {
      const superseded = await updateProposalStatus(pool, p.id, { status: "SUPERSEDED" });
      if (superseded) await syncCrmQuoteMirror(superseded);
    }
  }
  const updated = await updateProposalStatus(pool, proposalId, {
    status: "SENT",
    sentAt: now,
    frozenAt: now,
    publicToken,
    expiresAt,
    viewCount: 0,
    firstViewedAt: null,
    lastViewedAt: null,
    changeRequestAt: null,
    changeRequestNote: "",
  });

  if (!["PROPOSAL_SENT", "REVISION_REQUESTED", "PAYMENT_PENDING"].includes(deal.status)) {
    const { transitionDeal } = await import("./deals.js");
    await transitionDeal(dealId, {
      toStatus: "PROPOSAL_SENT",
      nextFollowUpAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      message: `Proposal v${proposal.version} sent.`,
    });
  }

  return {
    proposal: updated,
    publicUrl: publicQuoteUrl(publicToken),
    publicToken,
  };
}

export async function acceptDealProposal(dealId, proposalId) {
  const pool = getPool();
  if (pool) {
    const { acceptCrmQuoteVersion } = await import("./crm/crmQuoteWrites.js");
    return acceptCrmQuoteVersion(dealId, proposalId);
  }

  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };
  const proposals = await listProposalsForDeal(dealId);
  const proposal = proposals.find((p) => p.id === proposalId);
  if (!proposal) return { error: "Proposal not found.", status: 404 };
  if (proposal.status !== "SENT") {
    return { error: "Only sent proposals can be accepted.", status: 400 };
  }

  const now = new Date().toISOString();
  const updated = await updateProposalStatus(pool, proposalId, {
    status: "ACCEPTED",
    acceptedAt: now,
  });

  if (deal.status !== "PAYMENT_PENDING" && deal.status !== "CLOSED_WON") {
    const { transitionDeal } = await import("./deals.js");
    await transitionDeal(dealId, {
      toStatus: "PAYMENT_PENDING",
      nextFollowUpAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      message: `Proposal v${proposal.version} accepted — collect payment.`,
    });
  }

  void (async () => {
    try {
      const { getTravellerByLegacyDealId } = await import("./crm/travellers.js");
      const { runAutomation } = await import("./crm/crmAutomationEngine.js");
      const traveller = await getTravellerByLegacyDealId(dealId);
      const acceptCtx = {
        dealId,
        proposalId,
        traveller,
        proposalLabel: updated?.quoteNumber ?? `v${proposal.version}`,
      };
      await runAutomation("C9", {
        triggerKind: "event",
        idempotencyKey: `C9:accept:${proposalId}`,
        ctx: acceptCtx,
      });
      await runAutomation("D1", {
        triggerKind: "event",
        idempotencyKey: `D1:accept:${proposalId}`,
        ctx: acceptCtx,
      });
    } catch (err) {
      console.error("C9 quote accepted automation error", err);
    }
  })();

  return { proposal: updated };
}

export { PROPOSAL_STATUSES };

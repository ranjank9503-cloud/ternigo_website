import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";
import { getDealById } from "../deals.js";
import {
  computeQuoteCommercial,
  mapProposalRowForExport,
} from "../dealProposals.js";
import { newPublicQuoteToken, quoteExpiresAtFromSend, publicQuoteUrl } from "../quoteLinkUtils.js";
import { mirrorDealProposalFromVersionId } from "./crmQuoteLegacyMirror.js";
import {
  rollupQuoteVersionCommercial,
  syncLineItemsForQuoteVersion,
} from "./crmQuoteLineItems.js";
import { nextQuoteNumber } from "./crmSequences.js";
import {
  ensureCrmQuoteForDeal,
  mapVersionRow,
  refreshActiveVersionPointer,
  replaceQuoteOptionsForVersion,
} from "./crmQuotes.js";

function versionRowToProposal(version) {
  if (!version) return null;
  const id = version.legacyProposalId || version.id;
  return {
    id,
    dealId: version.dealId,
    version: version.version,
    quoteNumber: version.quoteNumber,
    title: version.title,
    summary: version.summary,
    amountPaise: version.amountPaise,
    currency: version.currency,
    status: version.status,
    bookingId: version.bookingId,
    costPaise: version.costPaise,
    discountPercent: version.discountPercent,
    marginPercent: version.marginPercent,
    approvalStatus: version.approvalStatus,
    approvalNote: version.approvalNote,
    frozenAt: version.frozenAt,
    sentAt: version.sentAt,
    acceptedAt: version.acceptedAt,
    publicToken: version.publicToken,
    expiresAt: version.expiresAt,
    viewCount: version.viewCount,
    firstViewedAt: version.firstViewedAt,
    lastViewedAt: version.lastViewedAt,
    changeRequestAt: version.changeRequestAt,
    changeRequestNote: version.changeRequestNote,
    createdAt: version.createdAt,
    updatedAt: version.updatedAt,
    crmVersionId: version.id,
  };
}

async function loadVersionByProposalRef(dealId, proposalRefId) {
  const pool = getPool();
  if (!pool) return null;
  const result = await pool.query(
    `SELECT v.* FROM crm_quote_versions v
     JOIN crm_quotes q ON q.id = v.quote_id
     WHERE q.deal_id = $1 AND (v.id = $2 OR v.legacy_proposal_id = $2)
     LIMIT 1`,
    [dealId, proposalRefId],
  );
  return result.rows[0] ? mapVersionRow(result.rows[0]) : null;
}

async function nextQuoteVersionNumber(quoteId) {
  const pool = getPool();
  const result = await pool.query(
    `SELECT COALESCE(MAX(version), 0) + 1 AS v FROM crm_quote_versions WHERE quote_id = $1`,
    [quoteId],
  );
  return Number(result.rows[0]?.v ?? 1);
}

export async function listQuoteVersionsAsProposals(dealId) {
  const pool = getPool();
  if (!pool) return null;

  const quote = await ensureCrmQuoteForDeal(dealId);
  if (!quote) return [];

  const result = await pool.query(
    `SELECT * FROM crm_quote_versions WHERE quote_id = $1 ORDER BY version DESC`,
    [quote.id],
  );
  return result.rows.map((row) => versionRowToProposal(mapVersionRow(row)));
}

async function persistVersionPatch(versionId, patch) {
  const pool = getPool();
  const now = new Date().toISOString();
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
    title: "title",
    summary: "summary",
  };

  const sets = ["updated_at = $2"];
  const params = [versionId, now];
  let i = 3;
  for (const [key, col] of Object.entries(fieldMap)) {
    if (patch[key] !== undefined) {
      sets.push(`${col} = $${i}`);
      params.push(patch[key]);
      i += 1;
    }
  }
  await pool.query(`UPDATE crm_quote_versions SET ${sets.join(", ")} WHERE id = $1`, params);
  const row = await pool.query(`SELECT * FROM crm_quote_versions WHERE id = $1`, [versionId]);
  const version = row.rows[0] ? mapVersionRow(row.rows[0]) : null;
  if (version) await mirrorDealProposalFromVersionId(version.id);
  return version;
}

export async function createCrmQuoteVersion(dealId, body) {
  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const pool = getPool();
  if (!pool) return { error: "CRM quotes require Postgres.", status: 503 };

  let amountPaise;
  if (body.amountPaise != null && body.amountPaise !== "") {
    amountPaise = Math.round(Number(body.amountPaise));
  } else if (body.amountInr != null && body.amountInr !== "") {
    amountPaise = Math.round(Number(body.amountInr) * 100);
  }
  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    return { error: "amountPaise (min 100) or amountInr is required.", status: 400 };
  }

  const quote = await ensureCrmQuoteForDeal(dealId);
  const versionId = randomUUID();
  const now = new Date().toISOString();
  const versionNum = await nextQuoteVersionNumber(quote.id);
  const quoteNumber = await nextQuoteNumber();
  const title = String(body.title ?? `Proposal for ${deal.destinationLabel || "trip"}`).trim();
  const summary = String(body.summary ?? "").trim();
  const bookingId = body.bookingId ? String(body.bookingId) : deal.bookingId;

  await pool.query(
    `INSERT INTO crm_quote_versions (
       id, quote_id, legacy_proposal_id, version, quote_number, title, summary,
       amount_paise, currency, cost_paise, discount_percent, margin_percent,
       approval_status, approval_note, status, booking_id, created_at, updated_at
     ) VALUES (
       $1,$2,$1,$3,$4,$5,$6,$7,'INR',NULL,0,NULL,'none','','DRAFT',$8,$9,$9
     )`,
  [
      versionId,
      quote.id,
      versionNum,
      quoteNumber,
      title,
      summary,
      amountPaise,
      bookingId,
      now,
    ],
  );

  await replaceQuoteOptionsForVersion(versionId, dealId, amountPaise);
  await syncLineItemsForQuoteVersion(versionId);
  await rollupQuoteVersionCommercial(versionId);
  await refreshActiveVersionPointer(quote.id);
  await mirrorDealProposalFromVersionId(versionId);

  const row = await pool.query(`SELECT * FROM crm_quote_versions WHERE id = $1`, [versionId]);
  const proposal = versionRowToProposal(mapVersionRow(row.rows[0]));
  return { proposal };
}

export async function patchCrmQuoteVersionCommercial(dealId, proposalRefId, body) {
  const version = await loadVersionByProposalRef(dealId, proposalRefId);
  if (!version) return { error: "Proposal not found.", status: 404 };
  if (version.frozenAt || version.status !== "DRAFT") {
    return { error: "Only draft proposals can be edited.", status: 400 };
  }

  let amountPaise = version.amountPaise;
  if (body.amountPaise != null && body.amountPaise !== "") {
    amountPaise = Math.round(Number(body.amountPaise));
  } else if (body.amountInr != null && body.amountInr !== "") {
    amountPaise = Math.round(Number(body.amountInr) * 100);
  }

  let costPaise = version.costPaise;
  if (body.costPaise != null && body.costPaise !== "") {
    costPaise = Math.round(Number(body.costPaise));
  } else if (body.costInr != null && body.costInr !== "") {
    costPaise = Math.round(Number(body.costInr) * 100);
  }

  const discount =
    body.discountPercent != null ? Number(body.discountPercent) : version.discountPercent ?? 0;

  await persistVersionPatch(version.id, {
    amountPaise,
    costPaise,
    discountPercent: Number.isFinite(discount) ? discount : 0,
  });

  const rollup = await rollupQuoteVersionCommercial(version.id);
  const wasPending = version.approvalStatus === "pending";
  const updated = await loadVersionByProposalRef(dealId, proposalRefId);

  if (rollup?.needsApproval && rollup.approvalStatus === "pending" && !wasPending) {
    void (async () => {
      try {
        const { getTravellerByLegacyDealId } = await import("./travellers.js");
        const { runAutomation } = await import("./crmAutomationEngine.js");
        const traveller = await getTravellerByLegacyDealId(dealId);
        await runAutomation("C4", {
          triggerKind: "event",
          idempotencyKey: `C4:proposal-pending:${version.id}`,
          ctx: { dealId, proposalId: proposalRefId, traveller, needsApproval: true },
        });
      } catch (err) {
        console.error("C4 quote approval automation error", err);
      }
    })();
  }

  return { proposal: versionRowToProposal(updated) };
}

export async function sendCrmQuoteVersion(dealId, proposalRefId) {
  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const version = await loadVersionByProposalRef(dealId, proposalRefId);
  if (!version) return { error: "Proposal not found.", status: 404 };
  if (version.status !== "DRAFT") {
    return { error: "Only draft proposals can be sent.", status: 400 };
  }

  await rollupQuoteVersionCommercial(version.id);
  const refreshed = await loadVersionByProposalRef(dealId, proposalRefId);
  if (refreshed.approvalStatus === "pending") {
    return { error: "Quote needs Team Lead approval before send (Q6).", status: 403 };
  }
  if (refreshed.approvalStatus === "rejected") {
    return { error: "Quote approval was rejected — revise commercial terms.", status: 400 };
  }

  const pool = getPool();
  const all = await pool.query(
    `SELECT v.* FROM crm_quote_versions v
     JOIN crm_quotes q ON q.id = v.quote_id WHERE q.deal_id = $1`,
    [dealId],
  );

  const now = new Date().toISOString();
  const publicToken = newPublicQuoteToken();
  const expiresAt = quoteExpiresAtFromSend(now);

  for (const row of all.rows) {
    const v = mapVersionRow(row);
    if (v.status === "SENT" && v.id !== refreshed.id) {
      await persistVersionPatch(v.id, { status: "SUPERSEDED" });
    }
  }

  const updated = await persistVersionPatch(refreshed.id, {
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

  const quoteRow = await pool.query(`SELECT quote_id FROM crm_quote_versions WHERE id = $1`, [
    refreshed.id,
  ]);
  if (quoteRow.rows[0]) await refreshActiveVersionPointer(quoteRow.rows[0].quote_id);

  if (!["PROPOSAL_SENT", "REVISION_REQUESTED", "PAYMENT_PENDING"].includes(deal.status)) {
    const { transitionDeal } = await import("../deals.js");
    await transitionDeal(dealId, {
      toStatus: "PROPOSAL_SENT",
      nextFollowUpAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      message: `Proposal v${refreshed.version} sent.`,
    });
  }

  const proposal = versionRowToProposal(updated);
  return {
    proposal,
    publicUrl: publicQuoteUrl(publicToken),
    publicToken,
  };
}

export async function acceptCrmQuoteVersion(dealId, proposalRefId) {
  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const version = await loadVersionByProposalRef(dealId, proposalRefId);
  if (!version) return { error: "Proposal not found.", status: 404 };
  if (version.status !== "SENT") {
    return { error: "Only sent proposals can be accepted.", status: 400 };
  }
  if (version.expiresAt && new Date(version.expiresAt).getTime() < Date.now()) {
    return { error: "Quote has expired.", status: 400 };
  }
  if (version.status === "SUPERSEDED") {
    return { error: "Quote was superseded.", status: 400 };
  }

  const now = new Date().toISOString();
  const updated = await persistVersionPatch(version.id, {
    status: "ACCEPTED",
    acceptedAt: now,
  });

  if (deal.status !== "PAYMENT_PENDING" && deal.status !== "CLOSED_WON") {
    const { transitionDeal } = await import("../deals.js");
    await transitionDeal(dealId, {
      toStatus: "PAYMENT_PENDING",
      nextFollowUpAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      message: `Proposal v${version.version} accepted — collect payment.`,
    });
  }

  void (async () => {
    try {
      const { getTravellerByLegacyDealId } = await import("./travellers.js");
      const { runAutomation } = await import("./crmAutomationEngine.js");
      const traveller = await getTravellerByLegacyDealId(dealId);
      const acceptCtx = {
        dealId,
        proposalId: proposalRefId,
        traveller,
        proposalLabel: updated?.quoteNumber ?? `v${version.version}`,
      };
      await runAutomation("C9", {
        triggerKind: "event",
        idempotencyKey: `C9:accept:${version.id}`,
        ctx: acceptCtx,
      });
      await runAutomation("D1", {
        triggerKind: "event",
        idempotencyKey: `D1:accept:${version.id}`,
        ctx: acceptCtx,
      });
    } catch (err) {
      console.error("C9 quote accepted automation error", err);
    }
  })();

  return { proposal: versionRowToProposal(updated) };
}

export async function createCrmQuoteRevision(dealId, body = {}) {
  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const proposals = (await listQuoteVersionsAsProposals(dealId)) ?? [];
  const existingDraft = proposals.find((p) => p.status === "DRAFT");
  if (existingDraft && !body.forceNew) {
    const { getDealDetail } = await import("../deals.js");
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

  const created = await createCrmQuoteVersion(dealId, {
    title: String(body.title ?? source.title).trim() || source.title,
    summary: revisionSummary,
    amountPaise: source.amountPaise,
    bookingId: source.bookingId,
  });
  if (created.error) return created;

  await persistVersionPatch(created.proposal.crmVersionId ?? created.proposal.id, {
    costPaise: source.costPaise,
    discountPercent: source.discountPercent ?? 0,
  });
  await rollupQuoteVersionCommercial(created.proposal.crmVersionId ?? created.proposal.id);

  if (deal.status === "REVISION_REQUESTED") {
    const { transitionDeal } = await import("../deals.js");
    await transitionDeal(dealId, {
      toStatus: "QUOTE_IN_PROGRESS",
      nextFollowUpAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
      message: `Quote revision draft ${created.proposal.quoteNumber ?? `v${created.proposal.version}`} started from traveller feedback.`,
    });
  }

  const { getDealDetail } = await import("../deals.js");
  const finalProposal = (
    await listQuoteVersionsAsProposals(dealId)
  )?.find((p) => p.status === "DRAFT");
  return {
    proposal: finalProposal ?? created.proposal,
    sourceProposalId: source.id,
    detail: await getDealDetail(dealId),
  };
}

export async function listPendingCrmQuoteApprovals() {
  const pool = getPool();
  if (!pool) return [];

  const result = await pool.query(
    `SELECT v.*, d.contact_name, d.destination_label, d.deal_number, d.assigned_to
     FROM crm_quote_versions v
     JOIN crm_quotes q ON q.id = v.quote_id
     JOIN deals d ON d.id = q.deal_id
     WHERE v.approval_status = 'pending'
     ORDER BY v.updated_at DESC`,
  );
  return result.rows.map((row) => ({
    ...versionRowToProposal(mapVersionRow(row)),
    contactName: row.contact_name,
    destinationLabel: row.destination_label,
    dealNumber: row.deal_number,
    assignedTo: row.assigned_to,
  }));
}

export async function resolveCrmQuoteApproval(versionRefId, body, actorId) {
  const decision = String(body.decision ?? "").trim();
  if (!["approve", "reject"].includes(decision)) {
    return { error: "decision must be approve or reject.", status: 400 };
  }
  const pool = getPool();
  const ex = await pool.query(
    `SELECT * FROM crm_quote_versions WHERE id = $1 OR legacy_proposal_id = $1 LIMIT 1`,
    [versionRefId],
  );
  if (!ex.rows[0]) return { error: "Proposal not found.", status: 404 };
  if (ex.rows[0].approval_status !== "pending") {
    return { error: "Proposal is not pending approval.", status: 400 };
  }
  const versionId = ex.rows[0].id;
  const updated = await persistVersionPatch(versionId, {
    approvalStatus: decision === "approve" ? "approved" : "rejected",
    approvalNote: String(body.note ?? ex.rows[0].approval_note ?? "").trim(),
  });
  void actorId;
  return { proposal: versionRowToProposal(updated) };
}

/** Backfill CRM versions from legacy deal_proposals when CRM empty. */
export async function ensureCrmQuotesBackfilledForDeal(dealId) {
  const pool = getPool();
  if (!pool) return;
  const count = await pool.query(
    `SELECT COUNT(*)::int AS n FROM crm_quote_versions v
     JOIN crm_quotes q ON q.id = v.quote_id WHERE q.deal_id = $1`,
    [dealId],
  );
  if (Number(count.rows[0]?.n) > 0) return;
  const { backfillCrmQuotesForDeal } = await import("./crmQuotes.js");
  await backfillCrmQuotesForDeal(dealId);
}

export async function findProposalExportByPublicToken(token) {
  const trimmed = String(token ?? "").trim();
  if (!trimmed) return null;
  const pool = getPool();
  if (!pool) return null;

  const result = await pool.query(`SELECT * FROM crm_quote_versions WHERE public_token = $1`, [
    trimmed,
  ]);
  if (result.rows[0]) {
    return versionRowToProposal(mapVersionRow(result.rows[0]));
  }

  const legacy = await pool.query(`SELECT * FROM deal_proposals WHERE public_token = $1`, [trimmed]);
  return legacy.rows[0] ? mapProposalRowForExport(legacy.rows[0]) : null;
}

export async function patchCrmQuotePublicFields(proposalRefId, patch) {
  const pool = getPool();
  const ex = await pool.query(
    `SELECT id FROM crm_quote_versions WHERE id = $1 OR legacy_proposal_id = $1 LIMIT 1`,
    [proposalRefId],
  );
  const versionId = ex.rows[0]?.id ?? proposalRefId;
  const updated = await persistVersionPatch(versionId, patch);
  return versionRowToProposal(updated);
}
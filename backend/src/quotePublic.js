import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPool } from "./db.js";
import { acceptDealProposal, mapProposalRowForExport } from "./dealProposals.js";
import { getDealById, insertDealEvent, transitionDeal } from "./deals.js";
import { listItineraryOptionsForDeal } from "./dealItineraryOptions.js";
import { logCrmActivity } from "./crm/crmActivities.js";
import { upsertTravellerFromDeal } from "./crm/travellers.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const proposalsFile = join(dataDir, "deal-proposals.json");

function loadJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf8"));
}

function saveJson(path, data) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2));
}

function firstName(fullName) {
  const name = String(fullName ?? "").trim();
  if (!name) return "Traveller";
  return name.split(/\s+/)[0] || "Traveller";
}

function proposalActionState(proposal) {
  if (!proposal) return { canAccept: false, canRequestChanges: false, blockReason: "not_found" };
  if (proposal.status === "ACCEPTED") {
    return { canAccept: false, canRequestChanges: false, blockReason: "already_accepted" };
  }
  if (proposal.status === "SUPERSEDED") {
    return { canAccept: false, canRequestChanges: false, blockReason: "superseded" };
  }
  if (proposal.status !== "SENT") {
    return { canAccept: false, canRequestChanges: false, blockReason: "not_available" };
  }
  if (proposal.expiresAt && new Date(proposal.expiresAt).getTime() < Date.now()) {
    return { canAccept: false, canRequestChanges: false, blockReason: "expired" };
  }
  return { canAccept: true, canRequestChanges: true, blockReason: "" };
}

async function findProposalByPublicToken(token) {
  const trimmed = String(token ?? "").trim();
  if (!trimmed) return null;

  const pool = getPool();
  if (!pool) {
    const all = loadJson(proposalsFile, []);
    const row = all.find((p) => p.publicToken === trimmed);
    return row ? mapProposalRowForExport(row) : null;
  }
  const { findProposalExportByPublicToken } = await import("./crm/crmQuoteWrites.js");
  return findProposalExportByPublicToken(trimmed);
}

async function patchProposalPublicFields(proposalId, patch) {
  const pool = getPool();
  const now = new Date().toISOString();
  if (!pool) {
    const all = loadJson(proposalsFile, []);
    const idx = all.findIndex((p) => p.id === proposalId);
    if (idx < 0) return null;
    all[idx] = { ...all[idx], ...patch, updatedAt: now };
    saveJson(proposalsFile, all);
    return mapProposalRowForExport(all[idx]);
  }

  const { patchCrmQuotePublicFields } = await import("./crm/crmQuoteWrites.js");
  return patchCrmQuotePublicFields(proposalId, patch);
}

async function logQuoteTravellerActivity(dealId, note, outcome) {
  const deal = await getDealById(dealId);
  if (!deal) return;
  const traveller = await upsertTravellerFromDeal(deal);
  if (!traveller?.id) return;
  await logCrmActivity({
    travellerId: traveller.id,
    channel: "web",
    direction: "inbound",
    outcome,
    note,
    authorId: "traveller",
    automated: false,
  });
}

function itinerarySharePathForOption(itineraryOption) {
  return itineraryOption?.shareToken && itineraryOption?.shareFinalizedAt
    ? `/booking/shared/${itineraryOption.shareToken}`
    : null;
}

async function buildPublicOptions(proposal, deal, itineraryOptions) {
  const activeItinerary = itineraryOptions.filter((o) => o.status !== "ARCHIVED");
  const byItineraryId = new Map(activeItinerary.map((o) => [o.id, o]));
  const byBookingId = new Map(activeItinerary.map((o) => [o.bookingId, o]));
  const fallbackAmount = proposal.amountPaise;

  const crmOptions = await (async () => {
    try {
      const { listCrmQuoteOptionsForPublicToken } = await import("./crm/crmQuotes.js");
      return await listCrmQuoteOptionsForPublicToken(proposal.publicToken);
    } catch {
      return [];
    }
  })();

  if (crmOptions.length) {
    return crmOptions.map((opt) => {
      const itinerary =
        (opt.dealItineraryOptionId && byItineraryId.get(opt.dealItineraryOptionId)) ||
        byBookingId.get(opt.bookingId);
      return {
        id: opt.dealItineraryOptionId || opt.id,
        optionCode: opt.optionCode,
        label: opt.label || opt.packageLabel || `Option ${opt.optionCode}`,
        packageLabel: opt.packageLabel,
        itineraryDayCount: opt.itineraryDayCount,
        amountPaise: opt.amountPaise ?? fallbackAmount,
        itinerarySharePath: itinerarySharePathForOption(itinerary),
        isPrimary: Boolean(opt.isRecommended),
      };
    });
  }

  return activeItinerary.map((o, index) => ({
    id: o.id,
    optionCode: ["A", "B", "C"][index] ?? String(index + 1),
    label: o.label || o.packageLabel,
    packageLabel: o.packageLabel,
    itineraryDayCount: o.itineraryDayCount,
    amountPaise: fallbackAmount,
    itinerarySharePath: itinerarySharePathForOption(o),
    isPrimary: o.isPrimary,
  }));
}

function buildPublicPayload(deal, proposal, publicOptions) {
  const actions = proposalActionState(proposal);
  const amountPaise = proposal.amountPaise;
  const requiresOptionPick = publicOptions.length > 1 && actions.canAccept;
  return {
    quote: {
      quoteNumber: proposal.quoteNumber,
      version: proposal.version,
      title: proposal.title,
      summary: proposal.summary,
      amountPaise,
      currency: proposal.currency,
      status: proposal.status,
      sentAt: proposal.sentAt,
      expiresAt: proposal.expiresAt,
      acceptedAt: proposal.acceptedAt,
      changeRequestAt: proposal.changeRequestAt ?? null,
      destinationLabel: deal.destinationLabel ?? "",
      contactFirstName: firstName(deal.contactName),
    },
    options: publicOptions,
    actions: {
      ...actions,
      requiresOptionPick,
    },
  };
}

export async function getPublicQuoteByToken(token, { recordView = true } = {}) {
  const proposal = await findProposalByPublicToken(token);
  if (!proposal) return { error: "Quote link not found.", status: 404 };

  const deal = await getDealById(proposal.dealId);
  if (!deal) return { error: "Quote link not found.", status: 404 };

  let current = proposal;
  if (recordView && proposal.status === "SENT") {
    const now = new Date().toISOString();
    const viewCount = (proposal.viewCount ?? 0) + 1;
    current = await patchProposalPublicFields(proposal.id, {
      viewCount,
      firstViewedAt: proposal.firstViewedAt ?? now,
      lastViewedAt: now,
    });
    if (viewCount === 1) {
      const pool = getPool();
      const nowEvent = new Date().toISOString();
      await insertDealEvent(pool, {
        id: randomUUID(),
        dealId: proposal.dealId,
        eventType: "quote_viewed",
        fromStatus: deal.status,
        toStatus: deal.status,
        message: `Traveller opened quote ${proposal.quoteNumber ?? `v${proposal.version}`}.`,
        metadata: { proposalId: proposal.id, publicToken: proposal.publicToken },
        createdAt: nowEvent,
      });
      void logQuoteTravellerActivity(
        proposal.dealId,
        `Q3: opened quote ${proposal.quoteNumber ?? `v${proposal.version}`}`,
        "quote_viewed",
      );
    }

    if (viewCount >= 3) {
      void (async () => {
        try {
          const traveller = await upsertTravellerFromDeal(deal);
          if (!traveller?.id) return;
          const { runAutomation } = await import("./crm/crmAutomationEngine.js");
          await runAutomation("C7", {
            triggerKind: "event",
            idempotencyKey: `C7:quote-view:${proposal.id}:${viewCount >= 10 ? "10" : "3"}`,
            ctx: {
              traveller,
              dealId: proposal.dealId,
              proposalId: proposal.id,
              viewCount,
              proposalLabel: proposal.quoteNumber ?? `v${proposal.version}`,
            },
          });
        } catch (err) {
          console.error("C7 hot quote automation error", err);
        }
      })();
    }
  }

  const itineraryOptions = await listItineraryOptionsForDeal(proposal.dealId);
  const publicOptions = await buildPublicOptions(current ?? proposal, deal, itineraryOptions);
  return { payload: buildPublicPayload(deal, current ?? proposal, publicOptions) };
}

export async function acceptPublicQuote(token, body = {}) {
  const proposal = await findProposalByPublicToken(token);
  if (!proposal) return { error: "Quote link not found.", status: 404 };

  const actions = proposalActionState(proposal);
  if (!actions.canAccept) {
    const messages = {
      expired: "This quote has expired. Ask your travel expert for a fresh link.",
      superseded: "A newer quote replaced this one. Use the latest link from your expert.",
      already_accepted: "This quote is already accepted.",
      not_available: "This quote is not available to accept.",
    };
    return {
      error: messages[actions.blockReason] ?? "Cannot accept this quote.",
      status: 400,
      blockReason: actions.blockReason,
    };
  }

  const deal = await getDealById(proposal.dealId);
  if (!deal) return { error: "Quote link not found.", status: 404 };

  const itineraryOptions = (await listItineraryOptionsForDeal(proposal.dealId)).filter(
    (o) => o.status !== "ARCHIVED",
  );

  let selectedItineraryOptionId = String(
    body.dealItineraryOptionId ?? body.selectedOptionId ?? "",
  ).trim();
  const optionCode = String(body.optionCode ?? "").trim().toUpperCase();
  if (!selectedItineraryOptionId && optionCode) {
    const publicOpts = await buildPublicOptions(proposal, deal, itineraryOptions);
    const match = publicOpts.find((o) => o.optionCode === optionCode);
    if (match) selectedItineraryOptionId = String(match.id);
  }

  if (itineraryOptions.length > 1) {
    if (!selectedItineraryOptionId) {
      return {
        error: "Choose an itinerary option (A, B, or C) before accepting.",
        status: 400,
        blockReason: "pick_option",
      };
    }
    if (!itineraryOptions.some((o) => o.id === selectedItineraryOptionId)) {
      return { error: "Invalid itinerary option.", status: 400 };
    }
  } else if (itineraryOptions.length === 1) {
    selectedItineraryOptionId = itineraryOptions[0].id;
  }

  if (selectedItineraryOptionId) {
    const { selectDealItineraryOption } = await import("./dealItineraryOptions.js");
    const picked = await selectDealItineraryOption(proposal.dealId, selectedItineraryOptionId);
    if (picked.error) return picked;
    const chosen = itineraryOptions.find((o) => o.id === selectedItineraryOptionId);
    if (chosen?.bookingId) {
      const { patchDealProposalFields } = await import("./dealProposals.js");
      await patchDealProposalFields(proposal.id, { bookingId: chosen.bookingId });
    }
  }

  const publicOptions = await buildPublicOptions(proposal, deal, itineraryOptions);
  const chosenOption = publicOptions.find((o) => o.id === selectedItineraryOptionId);
  const acceptAmountPaise = chosenOption?.amountPaise ?? proposal.amountPaise;
  if (
    acceptAmountPaise != null &&
    Number.isFinite(Number(acceptAmountPaise)) &&
    acceptAmountPaise !== proposal.amountPaise
  ) {
    const { patchDealProposalFields } = await import("./dealProposals.js");
    await patchDealProposalFields(proposal.id, { amountPaise: acceptAmountPaise });
  }

  const result = await acceptDealProposal(proposal.dealId, proposal.id);
  if (result.error) return result;

  const pool = getPool();
  await insertDealEvent(pool, {
    id: randomUUID(),
    dealId: proposal.dealId,
    eventType: "quote_accepted_public",
    fromStatus: null,
    toStatus: "PAYMENT_PENDING",
    message: `Traveller accepted quote ${proposal.quoteNumber ?? `v${proposal.version}`} via Q3 link.`,
    metadata: { proposalId: proposal.id },
    createdAt: new Date().toISOString(),
  });
  void logQuoteTravellerActivity(
    proposal.dealId,
    `Q3: accepted quote ${proposal.quoteNumber ?? `v${proposal.version}`}`,
    "quote_accepted",
  );

  const dealAfter = await getDealById(proposal.dealId);
  const optionsAfter = await listItineraryOptionsForDeal(proposal.dealId);
  const publicOptionsAfter = await buildPublicOptions(result.proposal, dealAfter, optionsAfter);
  return {
    proposal: result.proposal,
    payload: buildPublicPayload(dealAfter, result.proposal, publicOptionsAfter),
  };
}

export async function submitPublicQuoteChangeRequest(token, body) {
  const note = String(body?.note ?? body?.message ?? "").trim();
  if (note.length < 8) {
    return { error: "Tell us what to change (at least 8 characters).", status: 400 };
  }

  const proposal = await findProposalByPublicToken(token);
  if (!proposal) return { error: "Quote link not found.", status: 404 };

  const actions = proposalActionState(proposal);
  if (!actions.canRequestChanges) {
    return { error: "Changes cannot be requested on this quote.", status: 400, blockReason: actions.blockReason };
  }

  const now = new Date().toISOString();
  const updated = await patchProposalPublicFields(proposal.id, {
    changeRequestAt: now,
    changeRequestNote: note.slice(0, 4000),
  });

  const deal = await getDealById(proposal.dealId);
  const pool = getPool();

  if (deal && deal.status === "PROPOSAL_SENT") {
    await transitionDeal(proposal.dealId, {
      toStatus: "REVISION_REQUESTED",
      nextFollowUpAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
      message: `Traveller change request on quote ${proposal.quoteNumber ?? `v${proposal.version}`}.`,
    });
  } else {
    await insertDealEvent(pool, {
      id: randomUUID(),
      dealId: proposal.dealId,
      eventType: "quote_change_request",
      fromStatus: deal?.status ?? null,
      toStatus: deal?.status ?? null,
      message: `Traveller change request: ${note.slice(0, 240)}`,
      metadata: { proposalId: proposal.id },
      createdAt: now,
    });
  }

  void logQuoteTravellerActivity(proposal.dealId, `Q3 change request: ${note.slice(0, 500)}`, "quote_change_request");

  void (async () => {
    try {
      const traveller = deal ? await upsertTravellerFromDeal(deal) : null;
      if (!traveller?.id) return;
      const { runAutomation } = await import("./crm/crmAutomationEngine.js");
      await runAutomation("C10", {
        triggerKind: "event",
        idempotencyKey: `C10:change:${proposal.id}`,
        ctx: {
          dealId: proposal.dealId,
          proposalId: proposal.id,
          traveller,
          proposalLabel: proposal.quoteNumber ?? `v${proposal.version}`,
          changeRequestNote: note,
        },
      });
    } catch (err) {
      console.error("C10 change request automation error", err);
    }
  })();

  const itineraryOptions = await listItineraryOptionsForDeal(proposal.dealId);
  const merged = { ...proposal, ...updated, changeRequestAt: now, changeRequestNote: note };
  const publicOptions = await buildPublicOptions(merged, deal, itineraryOptions);
  return {
    proposal: updated,
    payload: buildPublicPayload(deal, merged, publicOptions),
  };
}
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CRM_REQUEST_TO_DEAL_STATUS,
  DEAL_STATUSES,
  LOSS_REASONS,
  TERMINAL_DEAL_STATUSES,
  getAllowedTransitions,
  isTerminalStatus,
  validateActiveDealFollowUp,
  validateDealTransition,
} from "./dealStateMachine.js";
import { getDefaultTeamLeadId } from "./crmAgents.js";
import { pickAssigneeForNewDeal } from "./crmAutoAssign.js";
import {
  countEffectiveLoadsForAgents,
  isOverCapacityForIncoming,
  resolveAgentMaxLeads,
  resolveIncomingLeadWeight,
} from "./crmAgentCapacity.js";
import { getCrmAutoAssignConfig } from "./crmAutoAssignConfig.js";
import { toIsoDateOnly } from "./dateUtils.js";
import { buildContactSearchSql, contactBlobMatches } from "./contactSearch.js";
import { getPool } from "./db.js";
import { resolveSelectedItinerary } from "./inquiryPackage.js";
import { buildDealAttribution, resolveDealAttribution } from "./leadAttribution.js";
import {
  nextFollowUpForLeadTier,
  scoreDealInput,
  explainLeadScoreForDeal,
} from "./leadScore.js";
import { normalizeTripContext, resolveTripContext } from "./tripContext.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const dealsFile = join(dataDir, "deals.json");
const eventsFile = join(dataDir, "deal-events.json");
const commsFile = join(dataDir, "deal-communications.json");

const DEFAULT_FIRST_TOUCH_MINUTES = 15;

/** Prefer deal columns; fall back to linked journey inquiry for older deals. */
const DEAL_SELECT = `
  SELECT d.*,
    COALESCE(NULLIF(d.package_slug, ''), i.package_slug, '') AS resolved_package_slug,
    COALESCE(NULLIF(d.package_label, ''), i.package_label, '') AS resolved_package_label,
    COALESCE(d.itinerary_day_count, i.itinerary_day_count) AS resolved_itinerary_day_count,
    CASE
      WHEN d.trip_context IS NOT NULL AND d.trip_context::text <> '{}'::text THEN d.trip_context
      ELSE COALESCE(i.trip_context, '{}'::jsonb)
    END AS resolved_trip_context
  FROM deals d
  LEFT JOIN journey_inquiries i ON i.id = d.inquiry_id
`;

function loadJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf8"));
}

function saveJson(path, data) {
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2));
}

function defaultNextFollowUp(now = new Date()) {
  return new Date(now.getTime() + DEFAULT_FIRST_TOUCH_MINUTES * 60 * 1000).toISOString();
}

function cleanString(value) {
  return String(value ?? "").trim();
}

export function mapDealRow(row) {
  const packageSlug =
    row.resolved_package_slug ??
    row.package_slug ??
    row.packageSlug ??
    row.selectedPackageSlug ??
    "";
  const packageLabel =
    row.resolved_package_label ??
    row.package_label ??
    row.packageLabel ??
    row.selectedPackageLabel ??
    "";
  const itineraryDayCount =
    row.resolved_itinerary_day_count ??
    row.itinerary_day_count ??
    row.itineraryDayCount ??
    null;
  const notes = row.notes ?? "";
  const selected = resolveSelectedItinerary({
    packageSlug,
    packageLabel,
    notes,
  });
  const tripContext = resolveTripContext({
    tripContext: row.resolved_trip_context ?? row.trip_context ?? row.tripContext,
    notes,
  });

  const mapped = {
    id: row.id,
    dealNumber: row.deal_number ?? row.dealNumber,
    sourceType: row.source_type ?? row.sourceType,
    sourceId: row.source_id ?? row.sourceId ?? null,
    inquiryId: row.inquiry_id ?? row.inquiryId ?? null,
    bookingId: row.booking_id ?? row.bookingId ?? null,
    status: row.status,
    contactName: row.contact_name ?? row.contactName ?? "",
    contactEmail: row.contact_email ?? row.contactEmail ?? "",
    contactPhone: row.contact_phone ?? row.contactPhone ?? "",
    destinationLabel: row.destination_label ?? row.destinationLabel ?? "",
    travelStyle: row.travel_style ?? row.travelStyle ?? "",
    duration: row.duration ?? "",
    travelers: row.travelers ?? null,
    departureDate: toIsoDateOnly(row.departure_date ?? row.departureDate),
    packageSlug,
    packageLabel,
    assignedTo: row.assigned_to ?? "",
    teamLeadId: row.team_lead_id ?? "",
    notes,
    selectedPackageSlug: selected.selectedPackageSlug,
    selectedPackageLabel: selected.selectedPackageLabel,
    itineraryDayCount:
      itineraryDayCount != null && itineraryDayCount !== ""
        ? Number(itineraryDayCount)
        : null,
    tripContext: tripContext ?? {},
    attribution: row.attribution && typeof row.attribution === "object" ? row.attribution : {},
    snoozeNote: row.snooze_note ?? "",
    lossReason: row.loss_reason ?? "",
    requirements: row.requirements ?? {},
    firstContactMadeAt: row.first_contact_made_at
      ? row.first_contact_made_at.toISOString()
      : null,
    nextFollowUpAt: row.next_follow_up_at ? row.next_follow_up_at.toISOString() : null,
    wakeUpDate: row.wake_up_date ? row.wake_up_date.toISOString() : null,
    ingestedAt: row.ingested_at
      ? row.ingested_at.toISOString()
      : row.ingestedAt ?? new Date().toISOString(),
    slaBreachCount: row.sla_breach_count ?? 0,
    slaWarningAt: row.sla_warning_at ? row.sla_warning_at.toISOString() : null,
    slaFirstTouchBreachedAt: row.sla_first_touch_breached_at
      ? row.sla_first_touch_breached_at.toISOString()
      : null,
    atRiskAt: row.at_risk_at ? row.at_risk_at.toISOString() : null,
    lastCustomerActivityAt: row.last_customer_activity_at
      ? row.last_customer_activity_at.toISOString()
      : null,
    createdAt: row.created_at
      ? row.created_at.toISOString()
      : row.createdAt ?? new Date().toISOString(),
    updatedAt: row.updated_at
      ? row.updated_at.toISOString()
      : row.updatedAt ?? new Date().toISOString(),
    statusChangedAt: row.status_changed_at
      ? row.status_changed_at.toISOString()
      : row.statusChangedAt ?? new Date().toISOString(),
    leadScoreBase:
      row.lead_score_base != null
        ? Number(row.lead_score_base)
        : row.leadScoreBase != null
          ? Number(row.leadScoreBase)
          : null,
    leadScoreFinal:
      row.lead_score_final != null
        ? Number(row.lead_score_final)
        : row.leadScoreFinal != null
          ? Number(row.leadScoreFinal)
          : null,
    leadComboFlag: row.lead_combo_flag ?? row.leadComboFlag ?? "",
    leadTier: row.lead_tier ?? row.leadTier ?? "",
    leadSla: row.lead_sla ?? row.leadSla ?? "",
  };
  try {
    mapped.leadScoreExplanation = explainLeadScoreForDeal(mapped);
  } catch {
    mapped.leadScoreExplanation = null;
  }
  return mapped;
}

async function nextDealNumberDb(pool) {
  const result = await pool.query(`SELECT COALESCE(MAX(deal_number), 0) + 1 AS n FROM deals`);
  return Number(result.rows[0]?.n ?? 1);
}

function nextDealNumberFile(all) {
  return all.reduce((m, r) => Math.max(m, Number(r.dealNumber) || 0), 0) + 1;
}

export async function insertDealEvent(pool, event) {
  if (pool) {
    await pool.query(
      `INSERT INTO deal_events (
         id, deal_id, event_type, from_status, to_status, message, metadata, created_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)`,
      [
        event.id,
        event.dealId,
        event.eventType,
        event.fromStatus,
        event.toStatus,
        event.message,
        JSON.stringify(event.metadata ?? {}),
        event.createdAt,
      ],
    );
    return;
  }
  const all = loadJson(eventsFile, []);
  all.push(event);
  saveJson(eventsFile, all);
}

function applyLeadScoreFields(draft, { overrideFollowUp = false } = {}) {
  const scored = scoreDealInput(draft);
  const next = {
    ...draft,
    leadScoreBase: scored.base_score,
    leadScoreFinal: scored.final_score,
    leadComboFlag: scored.combo_flag,
    leadTier: scored.tier,
    leadSla: scored.sla,
  };
  if (
    overrideFollowUp &&
    draft.status === "NEW_INGESTED" &&
    !draft.firstContactMadeAt &&
    draft.nextFollowUpAt == null
  ) {
    next.nextFollowUpAt = nextFollowUpForLeadTier(scored.tier, new Date(draft.ingestedAt ?? Date.now()));
  }
  return next;
}

function buildDealPayload(input) {
  const now = new Date();
  const ingestedAt = input.ingestedAt ?? now.toISOString();
  const explicitFollowUp = input.nextFollowUpAt !== undefined && input.nextFollowUpAt !== null;
  const draft = {
    id: input.id ?? randomUUID(),
    dealNumber: input.dealNumber,
    sourceType: input.sourceType,
    sourceId: input.sourceId ?? null,
    inquiryId: input.inquiryId ?? null,
    bookingId: input.bookingId ?? null,
    status: input.status ?? "NEW_INGESTED",
    contactName: input.contactName ?? "",
    contactEmail: input.contactEmail ?? "",
    contactPhone: input.contactPhone ?? "",
    destinationLabel: input.destinationLabel ?? "",
    travelStyle: input.travelStyle ?? "",
    duration: input.duration ?? "",
    travelers: input.travelers ?? null,
    departureDate: input.departureDate ?? null,
    assignedTo: input.assignedTo ?? "",
    teamLeadId: input.teamLeadId ?? "",
    notes: input.notes ?? "",
    snoozeNote: input.snoozeNote ?? "",
    lossReason: input.lossReason ?? "",
    packageSlug: input.packageSlug ?? "",
    packageLabel: input.packageLabel ?? "",
    itineraryDayCount: input.itineraryDayCount ?? null,
    tripContext: normalizeTripContext(input.tripContext ?? {}),
    attribution: buildDealAttribution({
      sourceType: input.sourceType,
      tripContext: input.tripContext ?? {},
      attribution: input.attribution,
      manualSource: input.manualSource ?? input.attribution?.manualSource,
    }),
    requirements: input.requirements ?? {},
    firstContactMadeAt: input.firstContactMadeAt ?? null,
    nextFollowUpAt: explicitFollowUp
      ? input.nextFollowUpAt
      : input.status === "ON_HOLD" || TERMINAL_DEAL_STATUSES.has(input.status)
        ? null
        : undefined,
    wakeUpDate: input.wakeUpDate ?? null,
    ingestedAt,
    slaBreachCount: input.slaBreachCount ?? 0,
    createdAt: input.createdAt ?? ingestedAt,
    updatedAt: now.toISOString(),
    statusChangedAt: input.statusChangedAt ?? ingestedAt,
  };
  if (draft.nextFollowUpAt === undefined && draft.status === "NEW_INGESTED") {
    draft.nextFollowUpAt = null;
  } else if (draft.nextFollowUpAt === undefined) {
    draft.nextFollowUpAt = defaultNextFollowUp(now);
  }
  return applyLeadScoreFields(draft, {
    overrideFollowUp: !explicitFollowUp && draft.status === "NEW_INGESTED",
  });
}

export async function recomputeAndPersistLeadScore(dealId) {
  const deal = await getDealById(dealId, { backfillScore: false });
  if (!deal) return null;
  const scored = scoreDealInput(deal);
  const pool = getPool();
  const now = new Date();

  const patch = {
    leadScoreBase: scored.base_score,
    leadScoreFinal: scored.final_score,
    leadComboFlag: scored.combo_flag,
    leadTier: scored.tier,
    leadSla: scored.sla,
    updatedAt: now.toISOString(),
  };

  if (!pool) {
    const all = loadJson(dealsFile, []);
    const idx = all.findIndex((d) => d.id === dealId);
    if (idx < 0) return null;
    all[idx] = { ...all[idx], ...patch };
    saveJson(dealsFile, all);
    return { ...all[idx], ...patch };
  }

  await pool.query(
    `UPDATE deals SET
       lead_score_base = $2,
       lead_score_final = $3,
       lead_combo_flag = $4,
       lead_tier = $5,
       lead_sla = $6,
       updated_at = $7
     WHERE id = $1`,
    [
      dealId,
      scored.base_score,
      scored.final_score,
      scored.combo_flag,
      scored.tier,
      scored.sla,
      now,
    ],
  );
  return { ...deal, ...patch };
}

async function backfillMissingLeadScores(pool, rows) {
  if (!pool) {
    let touched = false;
    const all = loadJson(dealsFile, []);
    for (const row of rows) {
      if (row.leadScoreFinal != null && row.leadScoreFinal !== "") continue;
      const idx = all.findIndex((d) => d.id === row.id);
      if (idx < 0) continue;
      const scored = scoreDealInput(all[idx]);
      all[idx] = {
        ...all[idx],
        leadScoreBase: scored.base_score,
        leadScoreFinal: scored.final_score,
        leadComboFlag: scored.combo_flag,
        leadTier: scored.tier,
        leadSla: scored.sla,
      };
      Object.assign(row, all[idx]);
      touched = true;
    }
    if (touched) saveJson(dealsFile, all);
    return;
  }

  const missing = rows.filter((r) => r.leadScoreFinal == null || r.leadScoreFinal === "");
  for (const row of missing.slice(0, 40)) {
    await recomputeAndPersistLeadScore(row.id);
    const scored = scoreDealInput(row);
    row.leadScoreBase = scored.base_score;
    row.leadScoreFinal = scored.final_score;
    row.leadComboFlag = scored.combo_flag;
    row.leadTier = scored.tier;
    row.leadSla = scored.sla;
  }
}

async function insertDeal(pool, deal) {
  if (pool) {
    await pool.query(
      `INSERT INTO deals (
         id, deal_number, source_type, source_id, inquiry_id, booking_id, status,
         contact_name, contact_email, contact_phone, destination_label,
         travel_style, duration, travelers, departure_date,
         assigned_to, team_lead_id, notes, snooze_note, loss_reason, requirements,
         package_slug, package_label, itinerary_day_count, trip_context, attribution,
         first_contact_made_at, next_follow_up_at, wake_up_date,
         ingested_at, sla_breach_count, created_at, updated_at, status_changed_at,
         lead_score_base, lead_score_final, lead_combo_flag, lead_tier, lead_sla
       ) VALUES (
         $1, $2, $3, $4, $5, $6, $7,
         $8, $9, $10, $11,
         $12, $13, $14, $15,
         $16, $17, $18, $19, $20, $21::jsonb,
         $22, $23, $24, $25::jsonb, $26::jsonb,
         $27, $28, $29,
         $30, $31, $32, $33, $34,
         $35, $36, $37, $38, $39
       )`,
      [
        deal.id,
        deal.dealNumber,
        deal.sourceType,
        deal.sourceId,
        deal.inquiryId,
        deal.bookingId,
        deal.status,
        deal.contactName,
        deal.contactEmail,
        deal.contactPhone,
        deal.destinationLabel,
        deal.travelStyle,
        deal.duration,
        deal.travelers,
        deal.departureDate,
        deal.assignedTo,
        deal.teamLeadId,
        deal.notes,
        deal.snoozeNote,
        deal.lossReason,
        JSON.stringify(deal.requirements),
        deal.packageSlug ?? "",
        deal.packageLabel ?? "",
        deal.itineraryDayCount,
        JSON.stringify(deal.tripContext ?? {}),
        JSON.stringify(deal.attribution ?? {}),
        deal.firstContactMadeAt,
        deal.nextFollowUpAt,
        deal.wakeUpDate,
        deal.ingestedAt,
        deal.slaBreachCount,
        deal.createdAt,
        deal.updatedAt,
        deal.statusChangedAt,
        deal.leadScoreBase,
        deal.leadScoreFinal,
        deal.leadComboFlag ?? "",
        deal.leadTier ?? "",
        deal.leadSla ?? "",
      ],
    );
    return;
  }
  const all = loadJson(dealsFile, []);
  all.push(deal);
  saveJson(dealsFile, all);
}

async function ensureDealBySource(payload, pool) {
  if (pool) {
    const existing = await pool.query(
      `SELECT id FROM deals WHERE source_type = $1 AND source_id = $2`,
      [payload.sourceType, payload.sourceId],
    );
    if (existing.rows.length > 0) return existing.rows[0].id;
  } else {
    const all = loadJson(dealsFile, []);
    if (all.some((d) => d.sourceType === payload.sourceType && d.sourceId === payload.sourceId)) {
      return null;
    }
  }

  const dealNumber = pool
    ? await nextDealNumberDb(pool)
    : nextDealNumberFile(loadJson(dealsFile, []));
  const deal = buildDealPayload({ ...payload, dealNumber });
  await insertDeal(pool, deal);
  await insertDealEvent(pool, {
    id: randomUUID(),
    dealId: deal.id,
    eventType: "created",
    fromStatus: null,
    toStatus: deal.status,
    message: `Deal created from ${payload.sourceType}.`,
    metadata: {
      sourceType: payload.sourceType,
      sourceId: payload.sourceId,
      leadScoreFinal: deal.leadScoreFinal,
      leadTier: deal.leadTier,
      leadComboFlag: deal.leadComboFlag,
      ...(payload.assignmentMetadata
        ? {
            assignmentReason: payload.assignmentMetadata.reason,
            assignment: payload.assignmentMetadata.metadata,
          }
        : {}),
    },
    createdAt: new Date().toISOString(),
  });

  if (!payload.skipIntakeAutomations) {
    try {
      const { runTravellerIntakeAutomations } = await import("./crm/crmAutomationIntake.js");
      await runTravellerIntakeAutomations({
        dealId: deal.id,
        idempotencyPrefix: `ingest:${payload.sourceType}:${payload.sourceId}`,
      });
    } catch (err) {
      console.error("CRM intake automations failed", deal.id, err);
    }
  }

  if (payload.assignmentMetadata) {
    try {
      const { recordCrmAssignEvent } = await import("./crm/crmAssignAudit.js");
      const meta = payload.assignmentMetadata;
      const ingestedMs = deal.ingestedAt ? new Date(deal.ingestedAt).getTime() : Date.now();
      const assignLatencyMs = Math.max(0, Date.now() - ingestedMs);
      await recordCrmAssignEvent({
        dealId: deal.id,
        agentId: deal.assignedTo,
        reason: meta.reason,
        metadata: meta.metadata ?? {},
        source: payload.sourceType,
        destinationLabel: deal.destinationLabel,
        leadTier: deal.leadTier,
        score: deal.leadScoreFinal,
        assignLatencyMs,
      });
    } catch (err) {
      console.error("CRM assign audit log failed", deal.id, err);
    }
  }

  return deal.id;
}

async function resolveMaxLeadsForAgentId(agentId) {
  const id = String(agentId ?? "").trim();
  if (!id) return null;
  const config = await getCrmAutoAssignConfig();
  const pool = getPool();
  if (pool) {
    const row = await pool.query(`SELECT max_active_leads FROM crm_agents WHERE id = $1`, [id]);
    if (row.rows[0]) {
      return resolveAgentMaxLeads({ maxActiveLeads: row.rows[0].max_active_leads }, config);
    }
  }
  return resolveAgentMaxLeads({}, config);
}

function previewAssignContextFromDealInput(input) {
  const scored = scoreDealInput({ ...input, status: input.status ?? "NEW_INGESTED" });
  return {
    packageSlug: input.packageSlug ?? "",
    destinationLabel: input.destinationLabel ?? input.destination ?? "",
    leadTier: scored.tier,
    locale: input.tripContext?.locale ?? input.tripContext?.language ?? "",
  };
}

export async function createDealFromInquiry(inquiry) {
  const pool = getPool();
  const tripContext = normalizeTripContext(inquiry.tripContext ?? {});
  const slots = tripContext.slots ?? {};
  const assignmentPick = await pickAssigneeForNewDeal({
    source: "inquiry_ingest",
    ...previewAssignContextFromDealInput({
      packageSlug: inquiry.packageSlug ?? slots.packageSlug ?? "",
      destinationLabel: inquiry.destination,
      travelStyle: inquiry.travelStyle,
      duration: inquiry.duration,
      travelers:
        slots.travelers ??
        (inquiry.travelers != null ? Number(inquiry.travelers) : null),
      tripContext,
      attribution: inquiry.attribution,
    }),
  });
  const assignedTo = assignmentPick.agentId;
  const teamLeadId = getDefaultTeamLeadId();
  const travelers =
    slots.travelers ??
    (inquiry.travelers != null ? Number(inquiry.travelers) : null);
  const departureDate =
    toIsoDateOnly(slots.startDate) ?? toIsoDateOnly(inquiry.departureDate);

  return ensureDealBySource(
    {
      sourceType: "inquiry",
      sourceId: inquiry.id,
      inquiryId: inquiry.id,
      bookingId: null,
      status: "NEW_INGESTED",
      assignedTo,
      teamLeadId,
      contactName: inquiry.fullName,
      contactEmail: inquiry.email,
      contactPhone: inquiry.phone,
      destinationLabel: inquiry.destination,
      travelStyle: inquiry.travelStyle,
      duration: inquiry.duration,
      travelers: Number.isFinite(travelers) && travelers > 0 ? Math.round(travelers) : null,
      departureDate: departureDate || null,
      notes: inquiry.notes,
      packageSlug: inquiry.packageSlug ?? slots.packageSlug ?? "",
      packageLabel: inquiry.packageLabel ?? "",
      itineraryDayCount:
        inquiry.itineraryDayCount ?? tripContext.dayCount ?? slots.dayCount ?? null,
      tripContext,
      attribution: inquiry.attribution,
      ingestedAt: inquiry.createdAt,
      createdAt: inquiry.createdAt,
      assignmentMetadata: assignmentPick,
    },
    pool,
  );
}

/** CRM / admin: create a lead without a homepage inquiry or booking. */
export async function createManualDeal(body = {}) {
  const pool = getPool();
  const explicitAssignee = cleanString(body.assignedTo);
  const assignmentPick = explicitAssignee
    ? null
    : await pickAssigneeForNewDeal({
        source: "manual_create",
        ...previewAssignContextFromDealInput({
          packageSlug: cleanString(body.packageSlug ?? body.destinationSlug).toLowerCase(),
          destinationLabel: cleanString(body.destinationLabel ?? body.destination),
          travelStyle: cleanString(body.travelStyle) || "Leisure",
          duration: cleanString(body.duration) || "5 - 7 Days",
          travelers:
            body.travelers != null && Number.isFinite(Number(body.travelers))
              ? Math.round(Number(body.travelers))
              : null,
          tripContext: body.tripContext,
          attribution: body.attribution,
          manualSource: cleanString(body.manualSource ?? body.entrySource).toLowerCase(),
        }),
      });
  const assignedTo = explicitAssignee || assignmentPick?.agentId || "";
  const teamLeadId = getDefaultTeamLeadId();
  const contactName = cleanString(body.contactName ?? body.fullName);
  const contactEmail = cleanString(body.contactEmail ?? body.email);
  const contactPhone = cleanString(body.contactPhone ?? body.phone);
  const destinationLabel = cleanString(body.destinationLabel ?? body.destination);
  const packageSlug = cleanString(body.packageSlug ?? body.destinationSlug).toLowerCase();
  const packageLabel = cleanString(body.packageLabel) || destinationLabel;
  const travelStyle = cleanString(body.travelStyle) || "Leisure";
  const duration = cleanString(body.duration) || "5 - 7 Days";
  const travelersRaw = body.travelers != null ? Number(body.travelers) : null;
  const travelers =
    Number.isFinite(travelersRaw) && travelersRaw > 0 ? Math.round(travelersRaw) : null;
  const departureDate =
    toIsoDateOnly(body.departureDate) ?? toIsoDateOnly(body.startDate);
  const notes = cleanString(body.notes);

  if (!contactName) {
    return { error: "Contact name is required.", status: 400 };
  }
  if (!contactPhone) {
    return { error: "Contact phone is required.", status: 400 };
  }

  const mergeIntoTravellerId = String(
    body.mergeIntoTravellerId ?? body.mergeTravellerId ?? "",
  ).trim();

  if (getPool() && !body.confirmDuplicate && !mergeIntoTravellerId) {
    const { findTravellerDuplicates } = await import("./crm/travellers.js");
    const dupes = await findTravellerDuplicates({
      phone: contactPhone,
      email: contactEmail,
    });
    if (dupes.length > 0) {
      return {
        error: "A traveller with this phone or email already exists.",
        status: 409,
        duplicates: dupes,
      };
    }
  }

  const requirements =
    body.requirements && typeof body.requirements === "object" ? body.requirements : {};
  const appliedReferralCode = cleanString(body.appliedReferralCode ?? body.referralCode);
  if (appliedReferralCode) {
    const { findUserByReferralCode } = await import("./referralCodes.js");
    const referralLookup = await findUserByReferralCode(appliedReferralCode);
    if (referralLookup.error) {
      return { error: referralLookup.error, status: referralLookup.status };
    }
    requirements.appliedReferralCode = appliedReferralCode;
  }

  const manualSource = cleanString(body.manualSource ?? body.entrySource).toLowerCase();
  const attribution = buildDealAttribution({
    sourceType: "manual",
    attribution: body.attribution,
    manualSource,
  });
  attribution.channel = "manual";
  if (manualSource) attribution.manualSource = manualSource;

  const sourceId = randomUUID();
  const dealId = await ensureDealBySource(
    {
      sourceType: "manual",
      sourceId,
      skipIntakeAutomations: true,
      inquiryId: null,
      bookingId: null,
      status: "NEW_INGESTED",
      assignedTo,
      teamLeadId,
      contactName,
      contactEmail,
      contactPhone,
      destinationLabel,
      travelStyle,
      duration,
      travelers,
      departureDate,
      notes,
      packageSlug,
      packageLabel,
      itineraryDayCount: body.itineraryDayCount ?? null,
      tripContext: normalizeTripContext(body.tripContext ?? {}),
      requirements,
      attribution,
      manualSource,
      ingestedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      ...(assignmentPick ? { assignmentMetadata: assignmentPick } : {}),
    },
    pool,
  );

  if (getPool()) {
    const { upsertTravellerFromDeal, mergeTravellersIntoPrimary, getTravellerById } =
      await import("./crm/travellers.js");
    const deal = await getDealById(dealId);
    if (deal) {
      const traveller = await upsertTravellerFromDeal(deal);
      if (mergeIntoTravellerId) {
        const target = await getTravellerById(mergeIntoTravellerId);
        if (!target) {
          return { error: "mergeIntoTravellerId not found.", status: 400 };
        }
        if (traveller && traveller.id !== mergeIntoTravellerId) {
          await mergeTravellersIntoPrimary(
            mergeIntoTravellerId,
            traveller.id,
            assignedTo || "manual_lead",
          );
        }
      }
    }
  }

  const detail = await buildDealDetailLight(dealId);
  const intakeIdempotencyPrefix = `ingest:manual:${sourceId}`;
  return {
    dealId,
    detail,
    travellerSynced: Boolean(getPool()),
    intakeIdempotencyPrefix: getPool() ? intakeIdempotencyPrefix : undefined,
    status: 201,
  };
}

export async function createDealFromBooking(booking) {
  const pool = getPool();
  const status =
    booking.status === "confirmed"
      ? "CLOSED_WON"
      : booking.status === "cancelled"
        ? "CLOSED_LOST"
        : "PROPOSAL_SENT";
  return ensureDealBySource(
    {
      sourceType: "booking",
      sourceId: booking.id,
      inquiryId: null,
      bookingId: booking.id,
      status,
      contactName: booking.contact?.fullName ?? "",
      contactEmail: booking.contact?.email ?? "",
      contactPhone: booking.contact?.phone ?? "",
      destinationLabel: booking.destinationName,
      travelStyle: booking.travelStyle,
      duration: booking.duration,
      travelers: booking.travelers,
      departureDate: booking.startDate,
      notes: booking.contact?.notes ?? "",
      packageSlug: booking.destinationSlug ?? "",
      packageLabel: booking.destinationName ?? "",
      itineraryDayCount: booking.days?.length ?? null,
      attribution: booking.attribution,
      lossReason: status === "CLOSED_LOST" ? "TRIP_CANCELLED" : "",
      ingestedAt: booking.createdAt,
      createdAt: booking.createdAt,
      nextFollowUpAt:
        status === "CLOSED_WON" || status === "CLOSED_LOST" ? null : defaultNextFollowUp(),
    },
    pool,
  );
}

async function migrateFromCrmRequests(pool) {
  if (!pool) {
    const crmRows = loadJson(join(dataDir, "crm-requests.json"), []);
    for (const row of crmRows) {
      const all = loadJson(dealsFile, []);
      if (all.some((d) => d.sourceType === row.sourceType && d.sourceId === row.sourceId)) {
        continue;
      }
      const status = CRM_REQUEST_TO_DEAL_STATUS[row.status] ?? "NEW_INGESTED";
      const deal = buildDealPayload({
        dealNumber: nextDealNumberFile(all),
        sourceType: row.sourceType,
        sourceId: row.sourceId,
        inquiryId: row.sourceType === "inquiry" ? row.sourceId : null,
        bookingId: row.bookingId,
        status,
        contactName: row.contactName,
        contactEmail: row.contactEmail,
        contactPhone: row.contactPhone,
        destinationLabel: row.destinationLabel,
        travelStyle: row.travelStyle,
        duration: row.duration,
        travelers: row.travelers,
        departureDate: row.startDate,
        assignedTo: row.assignedTo,
        notes: row.notes,
        lossReason: status === "CLOSED_LOST" ? "OTHER" : "",
        requirements: row.requirements,
        nextFollowUpAt:
          row.nextFollowUpAt ||
          (isTerminalStatus(status) ? null : defaultNextFollowUp()),
        ingestedAt: row.createdAt,
        createdAt: row.createdAt,
        statusChangedAt: row.statusChangedAt,
      });
      await insertDeal(null, deal);
    }
    return;
  }

  const requests = await pool.query(`SELECT * FROM crm_requests`);
  for (const row of requests.rows) {
    const exists = await pool.query(
      `SELECT id FROM deals WHERE source_type = $1 AND source_id = $2`,
      [row.source_type, row.source_id],
    );
    if (exists.rows.length > 0) continue;

    const status = CRM_REQUEST_TO_DEAL_STATUS[row.status] ?? "NEW_INGESTED";
    const dealNumber = await nextDealNumberDb(pool);
    const deal = buildDealPayload({
      dealNumber,
      sourceType: row.source_type,
      sourceId: row.source_id,
      inquiryId: row.source_type === "inquiry" ? row.source_id : null,
      bookingId: row.booking_id,
      status,
      contactName: row.contact_name,
      contactEmail: row.contact_email,
      contactPhone: row.contact_phone,
      destinationLabel: row.destination_label,
      travelStyle: row.travel_style,
      duration: row.duration,
      travelers: row.travelers,
      departureDate: row.start_date,
      assignedTo: row.assigned_to,
      notes: row.notes,
      lossReason:
        status === "CLOSED_LOST"
          ? row.closure_reason
            ? "OTHER"
            : "OTHER"
          : "",
      requirements: row.requirements,
      nextFollowUpAt: row.next_follow_up_at
        ? row.next_follow_up_at.toISOString()
        : isTerminalStatus(status)
          ? null
          : defaultNextFollowUp(),
      ingestedAt: row.created_at.toISOString(),
      createdAt: row.created_at.toISOString(),
      statusChangedAt: row.status_changed_at.toISOString(),
    });
    await insertDeal(pool, deal);
    await insertDealEvent(pool, {
      id: randomUUID(),
      dealId: deal.id,
      eventType: "migrated",
      fromStatus: row.status,
      toStatus: deal.status,
      message: "Migrated from crm_requests.",
      metadata: { crmRequestId: row.id },
      createdAt: new Date().toISOString(),
    });
  }
}

export async function syncDealsFromLegacy() {
  const pool = getPool();
  if (pool) {
    await migrateFromCrmRequests(pool);
  }
  const { listJourneyInquiries } = await import("./journeyInquiries.js");
  const { listBookings } = await import("./bookings.js");
  const [inquiries, bookings] = await Promise.all([listJourneyInquiries(), listBookings()]);
  for (const inquiry of inquiries) {
    await createDealFromInquiry(inquiry);
  }
  for (const booking of bookings) {
    await createDealFromBooking(booking);
  }
}

export async function searchDealsByContact(query) {
  await syncDealsFromLegacy();
  const q = String(query ?? "").trim();
  if (!q || q.length < 2) return [];

  const pool = getPool();

  if (!pool) {
    return loadJson(dealsFile, [])
      .filter((d) =>
        contactBlobMatches(q, [
          d.contactName,
          d.contactEmail,
          d.contactPhone,
          String(d.dealNumber),
        ]),
      )
      .slice(0, 25)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  const { whereSql, params } = buildContactSearchSql({
    query: q,
    nameColumn: "d.contact_name",
    emailColumn: "d.contact_email",
    phoneColumn: "d.contact_phone",
    extraClauses: ["d.deal_number::text ILIKE $1"],
    paramStart: 1,
  });

  const result = await pool.query(
    `${DEAL_SELECT}
     WHERE ${whereSql}
     ORDER BY d.created_at DESC
     LIMIT 25`,
    params,
  );
  return result.rows.map(mapDealRow);
}

export async function getLeadAttributionSummary() {
  await syncDealsFromLegacy();
  const pool = getPool();
  const byChannel = { homepage: 0, planner: 0, booking: 0, manual: 0, unknown: 0 };
  const byUtmSource = new Map();

  const tally = (deal) => {
    const attr = resolveDealAttribution(deal);
    const ch = attr.channel || "unknown";
    if (byChannel[ch] !== undefined) byChannel[ch] += 1;
    else byChannel.unknown += 1;
    const src = attr.utmSource;
    if (src) byUtmSource.set(src, (byUtmSource.get(src) ?? 0) + 1);
  };

  if (!pool) {
    for (const row of loadJson(dealsFile, [])) {
      tally(row);
    }
  } else {
    const result = await pool.query(`${DEAL_SELECT} ORDER BY d.created_at DESC`);
    for (const row of result.rows) {
      tally(mapDealRow(row));
    }
  }

  const utmSources = [...byUtmSource.entries()]
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  return {
    total: Object.values(byChannel).reduce((a, b) => a + b, 0),
    byChannel,
    utmSources,
  };
}

export async function listDeals(filters = {}) {
  await syncDealsFromLegacy();

  const status = String(filters.status ?? "").trim();
  const channel = String(filters.channel ?? "").trim().toLowerCase();
  const q = String(filters.q ?? "").trim().toLowerCase();
  const pool = getPool();

  if (!pool) {
    let rows = loadJson(dealsFile, []);
    if (status) rows = rows.filter((d) => d.status === status);
    if (channel) {
      rows = rows.filter((d) => resolveDealAttribution(d).channel === channel);
    }
    if (q) {
      rows = rows.filter((d) => {
        const hay = [
          d.contactName,
          d.contactEmail,
          d.contactPhone,
          d.destinationLabel,
          d.packageLabel,
          d.packageSlug,
          d.selectedPackageLabel,
          d.selectedPackageSlug,
          String(d.dealNumber),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });
    }
    rows = rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const mapped = rows.map((d) => mapDealRow(d));
    await backfillMissingLeadScores(pool, mapped);
    const { attachTokenSummariesToDeals } = await import("./dealPayments.js");
    return attachTokenSummariesToDeals(mapped);
  }

  const clauses = [];
  const params = [];
  if (status) {
    params.push(status);
    clauses.push(`d.status = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    const p = `$${params.length}`;
    clauses.push(
      `(d.contact_name ILIKE ${p} OR d.contact_email ILIKE ${p} OR d.contact_phone ILIKE ${p} OR d.destination_label ILIKE ${p} OR d.package_label ILIKE ${p} OR d.package_slug ILIKE ${p} OR i.package_label ILIKE ${p} OR i.package_slug ILIKE ${p} OR d.deal_number::text ILIKE ${p})`,
    );
  }
  if (channel) {
    params.push(channel);
    const p = `$${params.length}`;
    clauses.push(`(
      COALESCE(
        NULLIF(d.attribution->>'channel', ''),
        CASE
          WHEN d.source_type = 'manual' THEN 'manual'
          WHEN d.source_type = 'booking' THEN 'booking'
          WHEN d.trip_context->>'source' = 'planner' THEN 'planner'
          ELSE 'homepage'
        END
      ) = ${p}
    )`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const result = await pool.query(
    `${DEAL_SELECT} ${where} ORDER BY d.created_at DESC`,
    params,
  );
  const mapped = result.rows.map(mapDealRow);
  await backfillMissingLeadScores(pool, mapped);
  const { attachTokenSummariesToDeals } = await import("./dealPayments.js");
  return attachTokenSummariesToDeals(mapped);
}

export async function listDealTasks(filters = {}) {
  await syncDealsFromLegacy();
  const assignedTo = String(filters.assignedTo ?? "").trim();
  const overdueOnly = filters.overdue === "true" || filters.overdue === true;
  const pool = getPool();
  const now = new Date();

  const activeStatuses = DEAL_STATUSES.filter((s) => !isTerminalStatus(s) && s !== "ON_HOLD");

  if (!pool) {
    let rows = loadJson(dealsFile, []).filter((d) => activeStatuses.includes(d.status));
    if (assignedTo) rows = rows.filter((d) => d.assignedTo === assignedTo);
    if (overdueOnly) {
      rows = rows.filter((d) => d.nextFollowUpAt && new Date(d.nextFollowUpAt) <= now);
    }
    return rows.sort(
      (a, b) => new Date(a.nextFollowUpAt ?? 0) - new Date(b.nextFollowUpAt ?? 0),
    );
  }

  const params = [activeStatuses];
  let where = `d.status = ANY($1::text[]) AND d.next_follow_up_at IS NOT NULL`;
  if (assignedTo) {
    params.push(assignedTo);
    where += ` AND d.assigned_to = $${params.length}`;
  }
  if (overdueOnly) {
    params.push(now);
    where += ` AND d.next_follow_up_at <= $${params.length}`;
  }
  const result = await pool.query(
    `${DEAL_SELECT} WHERE ${where} ORDER BY d.next_follow_up_at ASC`,
    params,
  );
  return result.rows.map(mapDealRow);
}

export async function countOverdueTasks(assignedTo = "") {
  const tasks = await listDealTasks({
    overdue: true,
    assignedTo: assignedTo || undefined,
  });
  return tasks.length;
}

async function getDealRow(id, pool) {
  if (!pool) {
    return loadJson(dealsFile, []).find((d) => d.id === id) ?? null;
  }
  const result = await pool.query(`${DEAL_SELECT} WHERE d.id = $1`, [id]);
  return result.rows[0] ?? null;
}

function mapDealFromStorageRow(row, pool) {
  if (!row) return null;
  if (pool) return mapDealRow(row);
  return mapDealRow({
    ...row,
    deal_number: row.dealNumber ?? row.deal_number,
    package_slug: row.packageSlug ?? row.package_slug,
    package_label: row.packageLabel ?? row.package_label,
    itinerary_day_count: row.itineraryDayCount ?? row.itinerary_day_count,
  });
}

export async function getDealById(id, options = {}) {
  const backfillScore = options.backfillScore !== false;
  const pool = getPool();
  const row = await getDealRow(id, pool);
  const mapped = mapDealFromStorageRow(row, pool);
  if (!mapped) return null;
  if (backfillScore && (mapped.leadScoreFinal == null || mapped.leadScoreFinal === "")) {
    await recomputeAndPersistLeadScore(id);
    const refreshed = await getDealRow(id, pool);
    return mapDealFromStorageRow(refreshed, pool) ?? mapped;
  }
  return mapped;
}

export async function listDealEvents(dealId) {
  const pool = getPool();
  if (!pool) {
    return loadJson(eventsFile, [])
      .filter((e) => e.dealId === dealId && e.eventType !== "migrated_from_crm_requests")
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  const result = await pool.query(
    `SELECT id, deal_id, event_type, from_status, to_status, message, metadata, created_at
     FROM deal_events
     WHERE deal_id = $1 AND event_type != 'migrated_from_crm_requests'
     ORDER BY created_at DESC`,
    [dealId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    dealId: row.deal_id,
    eventType: row.event_type,
    fromStatus: row.from_status,
    toStatus: row.to_status,
    message: row.message ?? "",
    metadata: row.metadata ?? {},
    createdAt: row.created_at.toISOString(),
  }));
}

/** Fast create/read path — avoids dynamic imports that re-enter deals.js during ingest. */
export async function buildDealDetailLight(id) {
  const deal = await getDealById(id);
  if (!deal) return null;
  const events = await listDealEvents(id);
  return {
    deal,
    events,
    communications: [],
    proposals: [],
    payments: [],
    tripOperation: null,
    itineraryOptions: [],
    crmQuote: null,
    allowedTransitions: getAllowedTransitions(deal.status),
  };
}

export async function getDealDetail(id, options = {}) {
  const skipBackfill = Boolean(options.skipBackfill);
  const deal = await getDealById(id);
  if (!deal) return null;
  const events = await listDealEvents(id);
  const communications = await listDealCommunications(id);
  const [{ listProposalsForDeal }, { listPaymentsForDeal }, { getTripOperationByDealId }] =
    await Promise.all([
      import("./dealProposals.js"),
      import("./dealPayments.js"),
      import("./tripOperations.js"),
    ]);
  const [
    { ensureDealItineraryOptionsBackfill, listItineraryOptionsForDeal },
    proposals,
    payments,
    tripOperation,
  ] = await Promise.all([
    import("./dealItineraryOptions.js"),
    listProposalsForDeal(id),
    listPaymentsForDeal(id),
    getTripOperationByDealId(id),
  ]);
  if (!skipBackfill) {
    await ensureDealItineraryOptionsBackfill(id);
  }
  const itineraryOptions = await listItineraryOptionsForDeal(id);

  let crmQuote = null;
  if (getPool()) {
    const { backfillCrmQuotesForDeal, getCrmQuoteBundleForDeal } = await import(
      "./crm/crmQuotes.js"
    );
    crmQuote = await getCrmQuoteBundleForDeal(id);
    if (!skipBackfill && !crmQuote && proposals.length) {
      await backfillCrmQuotesForDeal(id);
      crmQuote = await getCrmQuoteBundleForDeal(id);
    }
  }

  return {
    deal,
    events,
    communications,
    proposals,
    payments,
    tripOperation,
    itineraryOptions,
    crmQuote,
    allowedTransitions: getAllowedTransitions(deal.status),
  };
}

export async function transitionDeal(id, body) {
  const toStatus = String(body.toStatus ?? "").trim();
  const message = String(body.message ?? "").trim();
  const deal = await getDealById(id);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const validation = validateDealTransition({
    fromStatus: deal.status,
    toStatus,
    body,
  });
  if (validation.error) return validation;

  const pool = getPool();
  const now = new Date();
  const updates = {
    status: toStatus,
    statusChangedAt: now.toISOString(),
    updatedAt: now.toISOString(),
    lossReason: validation.lossReason ?? (toStatus === "CLOSED_LOST" ? deal.lossReason : ""),
    snoozeNote: validation.snoozeNote ?? (toStatus === "ON_HOLD" ? "" : deal.snoozeNote),
    wakeUpDate: validation.wakeUpDate ?? (toStatus === "ON_HOLD" ? null : deal.wakeUpDate),
    nextFollowUpAt:
      validation.nextFollowUpAt ??
      (toStatus === "ON_HOLD" || isTerminalStatus(toStatus) ? null : deal.nextFollowUpAt),
  };

  if (toStatus === "ON_HOLD") {
    updates.nextFollowUpAt = null;
  }
  if (isTerminalStatus(toStatus)) {
    updates.nextFollowUpAt = null;
    updates.wakeUpDate = null;
  }
  if (toStatus !== "ON_HOLD") {
    updates.wakeUpDate = null;
  }

  const sqlParams = [
    id,
    updates.status,
    updates.lossReason ?? "",
    updates.snoozeNote ?? "",
    updates.wakeUpDate ?? null,
    updates.nextFollowUpAt ?? null,
    now,
    message ?? "",
  ];

  if (!pool) {
    const all = loadJson(dealsFile, []);
    const idx = all.findIndex((d) => d.id === id);
    if (idx < 0) return { error: "Deal not found.", status: 404 };
    all[idx] = { ...all[idx], ...updates };
    if (message) {
      all[idx].notes = all[idx].notes ? `${all[idx].notes}\n${message}` : message;
    }
    saveJson(dealsFile, all);
  } else {
    try {
      await pool.query(
        `UPDATE deals SET
           status = $2,
           loss_reason = $3,
           snooze_note = $4,
           wake_up_date = $5,
           next_follow_up_at = $6,
           at_risk_at = CASE WHEN $6::timestamptz IS NOT NULL THEN NULL ELSE at_risk_at END,
           updated_at = $7,
           status_changed_at = $7,
           notes = CASE WHEN $8 = '' THEN notes ELSE CASE WHEN notes = '' THEN $8 ELSE notes || E'\\n' || $8 END END
         WHERE id = $1`,
        sqlParams,
      );
    } catch (err) {
      console.error("deal transition UPDATE failed", err);
      return {
        error: err instanceof Error ? err.message : "Database update failed.",
        status: 500,
      };
    }
  }

  await insertDealEvent(pool, {
    id: randomUUID(),
    dealId: id,
    eventType: "status_change",
    fromStatus: deal.status,
    toStatus,
    message: message || `Status → ${toStatus}`,
    metadata: {
      nextFollowUpAt: updates.nextFollowUpAt,
      wakeUpDate: updates.wakeUpDate,
      lossReason: updates.lossReason,
    },
    createdAt: now.toISOString(),
  });

  if (toStatus === "CLOSED_WON") {
    const { handoverDealToTripOperations } = await import("./tripOperations.js");
    await handoverDealToTripOperations(id, { handoverNotes: message });
    try {
      const { accrueIncentiveForWonDeal } = await import("./crm/crmIncentives.js");
      await accrueIncentiveForWonDeal(id);
    } catch (err) {
      console.error("incentive accrual on won deal", err);
    }
  }

  try {
    const { notifyTravelersForDealStatusChange } = await import("./travelerNotifications.js");
    const updatedDeal = await getDealById(id);
    await notifyTravelersForDealStatusChange(updatedDeal ?? deal, deal.status, toStatus);
  } catch (err) {
    console.error("traveler notification status error", err);
  }

  return getDealDetail(id);
}

export async function attachBookingToDeal(dealId, bookingId, packageMeta = {}) {
  const deal = await getDealById(dealId);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const booking_id = String(bookingId ?? "").trim();
  if (!booking_id) return { error: "bookingId is required.", status: 400 };

  const packageSlug = cleanString(packageMeta.packageSlug ?? packageMeta.package_slug);
  const packageLabel = cleanString(packageMeta.packageLabel ?? packageMeta.package_label);
  const itineraryDayCountRaw = packageMeta.itineraryDayCount ?? packageMeta.itinerary_day_count;
  const itineraryDayCount =
    itineraryDayCountRaw != null && itineraryDayCountRaw !== ""
      ? Math.max(1, Math.round(Number(itineraryDayCountRaw)))
      : null;

  const pool = getPool();
  const now = new Date();

  if (!pool) {
    const all = loadJson(dealsFile, []);
    const idx = all.findIndex((d) => d.id === dealId);
    if (idx < 0) return { error: "Deal not found.", status: 404 };
    all[idx] = {
      ...all[idx],
      bookingId: booking_id,
      ...(packageSlug ? { packageSlug } : {}),
      ...(packageLabel ? { packageLabel } : {}),
      ...(itineraryDayCount ? { itineraryDayCount } : {}),
      updatedAt: now.toISOString(),
    };
    saveJson(dealsFile, all);
  } else {
    await pool.query(
      `UPDATE deals SET
         booking_id = $2,
         package_slug = COALESCE(NULLIF($3, ''), package_slug),
         package_label = COALESCE(NULLIF($4, ''), package_label),
         itinerary_day_count = COALESCE($5, itinerary_day_count),
         updated_at = $6
       WHERE id = $1`,
      [
        dealId,
        booking_id,
        packageSlug,
        packageLabel,
        itineraryDayCount,
        now,
      ],
    );
  }

  await insertDealEvent(pool, {
    id: randomUUID(),
    dealId,
    eventType: "itinerary_created",
    fromStatus: deal.status,
    toStatus: deal.status,
    message: packageLabel
      ? `Itinerary linked: ${packageLabel}.`
      : "Customer itinerary booking created and linked to this deal.",
    metadata: { bookingId: booking_id, packageSlug },
    createdAt: now.toISOString(),
  });

  return { deal: await getDealById(dealId), status: 200 };
}

async function syncInquiryFromDealPatch(inquiryId, patch, pool) {
  const inquiry_id = cleanString(inquiryId);
  if (!inquiry_id) return;

  if (!pool) {
    const path = join(dataDir, "inquiries.json");
    const all = loadJson(path, []);
    const idx = all.findIndex((row) => row.id === inquiry_id);
    if (idx < 0) return;
    if (patch.contactName !== undefined) all[idx].fullName = patch.contactName;
    if (patch.contactEmail !== undefined) all[idx].email = patch.contactEmail;
    if (patch.contactPhone !== undefined) all[idx].phone = patch.contactPhone;
    if (patch.destinationLabel !== undefined) all[idx].destination = patch.destinationLabel;
    if (patch.travelStyle !== undefined) all[idx].travelStyle = patch.travelStyle;
    if (patch.duration !== undefined) all[idx].duration = patch.duration;
    if (patch.notes !== undefined) all[idx].notes = patch.notes;
    if (patch.packageSlug !== undefined) all[idx].packageSlug = patch.packageSlug;
    if (patch.packageLabel !== undefined) all[idx].packageLabel = patch.packageLabel;
    saveJson(path, all);
    return;
  }

  const sets = [];
  const params = [inquiry_id];
  let i = 2;
  const columns = [
    ["contactName", "full_name"],
    ["contactEmail", "email"],
    ["contactPhone", "phone"],
    ["destinationLabel", "destination"],
    ["travelStyle", "travel_style"],
    ["duration", "duration"],
    ["notes", "notes"],
    ["packageSlug", "package_slug"],
    ["packageLabel", "package_label"],
  ];
  for (const [key, col] of columns) {
    if (patch[key] !== undefined) {
      sets.push(`${col} = $${i}`);
      params.push(patch[key]);
      i += 1;
    }
  }
  if (!sets.length) return;
  await pool.query(`UPDATE journey_inquiries SET ${sets.join(", ")} WHERE id = $1`, params);
}

export async function patchDeal(id, body) {
  const deal = await getDealById(id);
  if (!deal) return { error: "Deal not found.", status: 404 };

  const assignedTo = body.assignedTo !== undefined ? String(body.assignedTo).trim() : undefined;
  const nextFollowUpAt =
    body.nextFollowUpAt !== undefined ? String(body.nextFollowUpAt).trim() : undefined;
  const notes = body.notes !== undefined ? String(body.notes).trim() : undefined;

  const contactName =
    body.contactName !== undefined ? cleanString(body.contactName ?? body.fullName) : undefined;
  const contactEmail =
    body.contactEmail !== undefined ? cleanString(body.contactEmail ?? body.email) : undefined;
  const contactPhone =
    body.contactPhone !== undefined ? cleanString(body.contactPhone ?? body.phone) : undefined;
  const destinationLabel =
    body.destinationLabel !== undefined
      ? cleanString(body.destinationLabel ?? body.destination)
      : undefined;
  const packageSlug =
    body.packageSlug !== undefined
      ? cleanString(body.packageSlug ?? body.destinationSlug).toLowerCase()
      : undefined;
  const packageLabel =
    body.packageLabel !== undefined ? cleanString(body.packageLabel) : undefined;
  const travelStyle =
    body.travelStyle !== undefined ? cleanString(body.travelStyle) : undefined;
  const duration = body.duration !== undefined ? cleanString(body.duration) : undefined;
  const departureDate =
    body.departureDate !== undefined
      ? toIsoDateOnly(body.departureDate) ?? (body.departureDate === null ? null : undefined)
      : body.startDate !== undefined
        ? toIsoDateOnly(body.startDate)
        : undefined;
  const travelersRaw = body.travelers !== undefined ? body.travelers : undefined;
  const travelers =
    travelersRaw !== undefined
      ? travelersRaw === null || travelersRaw === ""
        ? null
        : Number.isFinite(Number(travelersRaw)) && Number(travelersRaw) > 0
          ? Math.round(Number(travelersRaw))
          : null
      : undefined;

  if (contactName !== undefined && !contactName) {
    return { error: "Contact name is required.", status: 400 };
  }
  if (contactEmail !== undefined && !contactEmail) {
    return { error: "Contact email is required.", status: 400 };
  }
  if (contactPhone !== undefined && !contactPhone) {
    return { error: "Contact phone is required.", status: 400 };
  }

  const draft = { ...deal };
  if (assignedTo !== undefined) draft.assignedTo = assignedTo;
  if (nextFollowUpAt !== undefined) draft.nextFollowUpAt = nextFollowUpAt || null;
  if (notes !== undefined) draft.notes = notes;
  if (contactName !== undefined) draft.contactName = contactName;
  if (contactEmail !== undefined) draft.contactEmail = contactEmail;
  if (contactPhone !== undefined) draft.contactPhone = contactPhone;
  if (destinationLabel !== undefined) draft.destinationLabel = destinationLabel;
  if (packageSlug !== undefined) draft.packageSlug = packageSlug;
  if (packageLabel !== undefined) {
    draft.packageLabel = packageLabel;
    draft.selectedPackageLabel = packageLabel;
  }
  if (packageSlug !== undefined) draft.selectedPackageSlug = packageSlug;
  if (travelStyle !== undefined) draft.travelStyle = travelStyle;
  if (duration !== undefined) draft.duration = duration;
  if (departureDate !== undefined) draft.departureDate = departureDate;
  if (travelers !== undefined) draft.travelers = travelers;

  // Assignment-only (or notes-only) patches must not fail when follow-up is overdue.
  if (nextFollowUpAt !== undefined) {
    const followUpError = validateActiveDealFollowUp(draft);
    if (followUpError) return followUpError;
  }

  const pool = getPool();
  const now = new Date();
  const inquiryPatch = {
    contactName,
    contactEmail,
    contactPhone,
    destinationLabel,
    travelStyle,
    duration,
    notes,
    packageSlug,
    packageLabel,
  };

  if (!pool) {
    const all = loadJson(dealsFile, []);
    const idx = all.findIndex((d) => d.id === id);
    if (idx < 0) return { error: "Deal not found.", status: 404 };
    const previousAssignee = all[idx].assignedTo ?? "";
    const fileDraft = { ...all[idx] };
    if (assignedTo !== undefined) fileDraft.assignedTo = assignedTo;
    if (nextFollowUpAt !== undefined) fileDraft.nextFollowUpAt = nextFollowUpAt || null;
    if (notes !== undefined) fileDraft.notes = notes;
    if (contactName !== undefined) fileDraft.contactName = contactName;
    if (contactEmail !== undefined) fileDraft.contactEmail = contactEmail;
    if (contactPhone !== undefined) fileDraft.contactPhone = contactPhone;
    if (destinationLabel !== undefined) fileDraft.destinationLabel = destinationLabel;
    if (packageSlug !== undefined) fileDraft.packageSlug = packageSlug;
    if (packageLabel !== undefined) fileDraft.packageLabel = packageLabel;
    if (travelStyle !== undefined) fileDraft.travelStyle = travelStyle;
    if (duration !== undefined) fileDraft.duration = duration;
    if (departureDate !== undefined) fileDraft.departureDate = departureDate;
    if (travelers !== undefined) fileDraft.travelers = travelers;
    fileDraft.updatedAt = now.toISOString();
    all[idx] = fileDraft;
    saveJson(dealsFile, all);
    if (assignedTo !== undefined && assignedTo !== previousAssignee) {
      await insertDealEvent(pool, {
        id: randomUUID(),
        dealId: id,
        eventType: "assignment_changed",
        fromStatus: deal.status,
        toStatus: deal.status,
        message: assignedTo ? `Assigned to ${assignedTo}.` : "Assignee cleared.",
        metadata: { previousAssignee, assignedTo },
        createdAt: now.toISOString(),
      });
    }
    const leadFieldsTouched =
      contactName !== undefined ||
      contactEmail !== undefined ||
      contactPhone !== undefined ||
      destinationLabel !== undefined ||
      packageSlug !== undefined ||
      packageLabel !== undefined ||
      travelStyle !== undefined ||
      duration !== undefined ||
      departureDate !== undefined ||
      travelers !== undefined ||
      notes !== undefined;
    if (deal.inquiryId && leadFieldsTouched) {
      await syncInquiryFromDealPatch(deal.inquiryId, inquiryPatch, pool);
    }
    if (leadFieldsTouched && deal.bookingId) {
      const { updateBookingLeadFields } = await import("./bookings.js");
      await updateBookingLeadFields(deal.bookingId, {
        fullName: contactName ?? fileDraft.contactName,
        email: contactEmail ?? fileDraft.contactEmail,
        phone: contactPhone ?? fileDraft.contactPhone,
        notes: notes ?? fileDraft.notes,
        travelers: travelers !== undefined ? travelers : fileDraft.travelers,
        startDate: departureDate !== undefined ? departureDate : fileDraft.departureDate,
        travelStyle: travelStyle ?? fileDraft.travelStyle,
        duration: duration ?? fileDraft.duration,
        destinationName: destinationLabel ?? fileDraft.destinationLabel,
        destinationSlug: packageSlug ?? fileDraft.packageSlug,
      });
    }
    if (leadFieldsTouched) {
      await insertDealEvent(pool, {
        id: randomUUID(),
        dealId: id,
        eventType: "lead_details_updated",
        fromStatus: deal.status,
        toStatus: deal.status,
        message: "Lead / traveller details updated.",
        metadata: {},
        createdAt: now.toISOString(),
      });
      await recomputeAndPersistLeadScore(id);
      const scored = await getDealById(id);
      if (scored) all[idx] = { ...all[idx], ...scored };
    }
    const warnings = [];
    if (
      assignedTo !== undefined &&
      assignedTo &&
      assignedTo !== String(deal.assignedTo ?? "").trim()
    ) {
      const config = await getCrmAutoAssignConfig();
      const max = await resolveMaxLeadsForAgentId(assignedTo);
      if (max !== null) {
        const loads = await countEffectiveLoadsForAgents([assignedTo], config, {
          excludeDealId: id,
        });
        const over = isOverCapacityForIncoming(
          loads[assignedTo] ?? 0,
          max,
          config,
          deal.leadTier,
          resolveIncomingLeadWeight(config, deal.leadTier),
        );
        if (over) warnings.push("agent_over_capacity");
      }
    }
    return { deal: mapDealRow(all[idx]), warnings: warnings.length ? warnings : undefined };
  }

  const sets = ["updated_at = $2"];
  const params = [id, now];
  let i = 3;
  if (assignedTo !== undefined) {
    sets.push(`assigned_to = $${i}`);
    params.push(assignedTo);
    i += 1;
  }
  if (nextFollowUpAt !== undefined) {
    sets.push(`next_follow_up_at = $${i}`);
    params.push(nextFollowUpAt || null);
    i += 1;
    sets.push(`at_risk_at = NULL`);
  }
  if (notes !== undefined) {
    sets.push(`notes = $${i}`);
    params.push(notes);
    i += 1;
  }
  if (contactName !== undefined) {
    sets.push(`contact_name = $${i}`);
    params.push(contactName);
    i += 1;
  }
  if (contactEmail !== undefined) {
    sets.push(`contact_email = $${i}`);
    params.push(contactEmail);
    i += 1;
  }
  if (contactPhone !== undefined) {
    sets.push(`contact_phone = $${i}`);
    params.push(contactPhone);
    i += 1;
  }
  if (destinationLabel !== undefined) {
    sets.push(`destination_label = $${i}`);
    params.push(destinationLabel);
    i += 1;
  }
  if (packageSlug !== undefined) {
    sets.push(`package_slug = $${i}`);
    params.push(packageSlug);
    i += 1;
  }
  if (packageLabel !== undefined) {
    sets.push(`package_label = $${i}`);
    params.push(packageLabel);
    i += 1;
  }
  if (travelStyle !== undefined) {
    sets.push(`travel_style = $${i}`);
    params.push(travelStyle);
    i += 1;
  }
  if (duration !== undefined) {
    sets.push(`duration = $${i}`);
    params.push(duration);
    i += 1;
  }
  if (departureDate !== undefined) {
    sets.push(`departure_date = $${i}`);
    params.push(departureDate);
    i += 1;
  }
  if (travelers !== undefined) {
    sets.push(`travelers = $${i}`);
    params.push(travelers);
    i += 1;
  }
  await pool.query(`UPDATE deals SET ${sets.join(", ")} WHERE id = $1`, params);

  if (assignedTo !== undefined && assignedTo !== deal.assignedTo) {
    await insertDealEvent(pool, {
      id: randomUUID(),
      dealId: id,
      eventType: "assignment_changed",
      fromStatus: deal.status,
      toStatus: deal.status,
      message: assignedTo
        ? `Assigned to ${assignedTo}.`
        : "Assignee cleared.",
      metadata: { previousAssignee: deal.assignedTo ?? "", assignedTo },
      createdAt: now.toISOString(),
    });
  }

  const leadFieldsTouched =
    contactName !== undefined ||
    contactEmail !== undefined ||
    contactPhone !== undefined ||
    destinationLabel !== undefined ||
    packageSlug !== undefined ||
    packageLabel !== undefined ||
    travelStyle !== undefined ||
    duration !== undefined ||
    departureDate !== undefined ||
    travelers !== undefined ||
    notes !== undefined;

  if (deal.inquiryId && leadFieldsTouched) {
    await syncInquiryFromDealPatch(deal.inquiryId, inquiryPatch, pool);
  }

  const updatedDeal = await getDealById(id);
  if (updatedDeal?.bookingId && leadFieldsTouched) {
    const { updateBookingLeadFields } = await import("./bookings.js");
    await updateBookingLeadFields(updatedDeal.bookingId, {
      fullName: updatedDeal.contactName,
      email: updatedDeal.contactEmail,
      phone: updatedDeal.contactPhone,
      notes: updatedDeal.notes,
      travelers: updatedDeal.travelers,
      startDate: updatedDeal.departureDate,
      travelStyle: updatedDeal.travelStyle,
      duration: updatedDeal.duration,
      destinationName: updatedDeal.destinationLabel,
      destinationSlug: updatedDeal.selectedPackageSlug || packageSlug,
    });
  }

  if (leadFieldsTouched) {
    await insertDealEvent(pool, {
      id: randomUUID(),
      dealId: id,
      eventType: "lead_details_updated",
      fromStatus: deal.status,
      toStatus: deal.status,
      message: "Lead / traveller details updated.",
      metadata: {},
      createdAt: now.toISOString(),
    });
    await recomputeAndPersistLeadScore(id);
  }

  const warnings = [];
  if (
    assignedTo !== undefined &&
    assignedTo &&
    assignedTo !== String(deal.assignedTo ?? "").trim()
  ) {
    const assignConfig = await getCrmAutoAssignConfig();
    const max = await resolveMaxLeadsForAgentId(assignedTo);
    if (max !== null) {
      const loads = await countEffectiveLoadsForAgents([assignedTo], assignConfig, {
        excludeDealId: id,
      });
      const over = isOverCapacityForIncoming(
        loads[assignedTo] ?? 0,
        max,
        assignConfig,
        deal.leadTier,
        resolveIncomingLeadWeight(assignConfig, deal.leadTier),
      );
      if (over) warnings.push("agent_over_capacity");
    }
  }

  return { deal: await getDealById(id), warnings: warnings.length ? warnings : undefined };
}

export async function logDealCommunication(id, body) {
  const channel = String(body.channel ?? "call").trim();
  const direction = String(body.direction ?? "outbound").trim();
  const note = String(body.note ?? "").trim();
  if (!note) return { error: "note is required.", status: 400 };

  const deal = await getDealById(id);
  if (!deal) return { error: "Deal not found.", status: 404 };
  if (isTerminalStatus(deal.status)) {
    return { error: "Cannot log communication on a closed deal.", status: 400 };
  }

  const pool = getPool();
  const now = new Date();
  const comm = {
    id: randomUUID(),
    dealId: id,
    channel,
    direction,
    note,
    createdAt: now.toISOString(),
  };

  if (pool) {
    await pool.query(
      `INSERT INTO deal_communications (id, deal_id, channel, direction, note, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [comm.id, comm.dealId, comm.channel, comm.direction, comm.note, comm.createdAt],
    );
  } else {
    const all = loadJson(commsFile, []);
    all.push(comm);
    saveJson(commsFile, all);
  }

  let firstContactMadeAt = deal.firstContactMadeAt;
  if (direction === "inbound") {
    if (pool) {
      await pool.query(
        `UPDATE deals SET last_customer_activity_at = $2, updated_at = $2 WHERE id = $1`,
        [id, now],
      );
    } else {
      const deals = loadJson(dealsFile, []);
      const idx = deals.findIndex((d) => d.id === id);
      if (idx >= 0) {
        deals[idx].lastCustomerActivityAt = now.toISOString();
        deals[idx].updatedAt = now.toISOString();
        saveJson(dealsFile, deals);
      }
    }
  }

  let justSetFirstContact = false;
  if (direction === "outbound" && !firstContactMadeAt) {
    justSetFirstContact = true;
    firstContactMadeAt = now.toISOString();
    if (pool) {
      await pool.query(`UPDATE deals SET first_contact_made_at = $2, updated_at = $3 WHERE id = $1`, [
        id,
        firstContactMadeAt,
        now,
      ]);
    } else {
      const deals = loadJson(dealsFile, []);
      const idx = deals.findIndex((d) => d.id === id);
      if (idx >= 0) {
        deals[idx].firstContactMadeAt = firstContactMadeAt;
        deals[idx].updatedAt = now.toISOString();
        saveJson(dealsFile, deals);
      }
    }
  }

  await insertDealEvent(pool, {
    id: randomUUID(),
    dealId: id,
    eventType: "communication",
    fromStatus: deal.status,
    toStatus: deal.status,
    message: `${direction} ${channel}: ${note}`,
    metadata: { channel, direction },
    createdAt: now.toISOString(),
  });

  let autoAdvanced = false;
  if (direction === "outbound" && deal.status === "DISCOVERY_PENDING" && justSetFirstContact) {
    const transition = await transitionDeal(id, {
      toStatus: "QUOTE_IN_PROGRESS",
      nextFollowUpAt: body.nextFollowUpAt || defaultNextFollowUp(now),
      message: "Auto-advanced after first outbound contact.",
    });
    if (transition && !transition.error) autoAdvanced = true;
    if (transition && !transition.error) {
      return { ...transition, communication: comm, autoAdvanced };
    }
    const detail = await getDealDetail(id);
    return {
      ...(detail ?? { deal: await getDealById(id) }),
      communication: comm,
      autoAdvanced,
      transitionError: transition?.error ?? "Status could not be advanced.",
    };
  }

  return { ...(await getDealDetail(id)), communication: comm, autoAdvanced };
}

export async function listDealCommunications(dealId) {
  const pool = getPool();
  if (!pool) {
    return loadJson(commsFile, [])
      .filter((c) => c.dealId === dealId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  const result = await pool.query(
    `SELECT id, deal_id, channel, direction, note, created_at
     FROM deal_communications WHERE deal_id = $1 ORDER BY created_at DESC`,
    [dealId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    dealId: row.deal_id,
    channel: row.channel,
    direction: row.direction,
    note: row.note,
    createdAt: row.created_at.toISOString(),
  }));
}

export async function getDealWorkflowMeta() {
  const { getTripOperationsWorkflowMeta } = await import("./tripOperations.js");
  const { PROPOSAL_STATUSES } = await import("./dealProposals.js");
  return {
    statuses: DEAL_STATUSES,
    lossReasons: LOSS_REASONS,
    defaultFirstTouchMinutes: DEFAULT_FIRST_TOUCH_MINUTES,
    proposalStatuses: PROPOSAL_STATUSES,
    tripOperationStatuses: getTripOperationsWorkflowMeta().statuses,
  };
}

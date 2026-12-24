import { API_BASE } from "@/lib/api";
import { getAdminToken } from "@/lib/adminAuth";

export type LeadAttributionRecord = {
  channel?: string;
  manualSource?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  landingPath?: string;
  referrer?: string;
  capturedAt?: string;
};

export type LeadAttributionSummary = {
  total: number;
  byChannel: Record<string, number>;
  utmSources: { source: string; count: number }[];
};

export type DealTripContext = {
  source?: "planner" | "homepage";
  plannerMessage?: string;
  userNotes?: string;
  dayCount?: number;
  slots?: {
    packageSlug?: string;
    destinationSlug?: string;
    dayCount?: number;
    durationLabel?: string;
    travelStyle?: string;
    startDate?: string;
    initialMessage?: string;
    vibeId?: string;
    originCity?: string;
    travelers?: number;
    budgetBand?: string;
    month?: string;
  };
};

export type DealRecord = {
  id: string;
  dealNumber: number;
  sourceType: string;
  sourceId: string | null;
  inquiryId: string | null;
  bookingId: string | null;
  status: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  destinationLabel: string;
  selectedPackageSlug: string;
  selectedPackageLabel: string;
  itineraryDayCount: number | null;
  tripContext: DealTripContext;
  attribution?: LeadAttributionRecord;
  travelStyle: string;
  duration: string;
  notes: string;
  travelers: number | null;
  departureDate: string | null;
  assignedTo: string;
  teamLeadId: string;
  snoozeNote: string;
  lossReason: string;
  requirements: Record<string, unknown>;
  firstContactMadeAt: string | null;
  nextFollowUpAt: string | null;
  wakeUpDate: string | null;
  ingestedAt: string;
  slaBreachCount: number;
  slaWarningAt: string | null;
  slaFirstTouchBreachedAt: string | null;
  atRiskAt: string | null;
  lastCustomerActivityAt: string | null;
  createdAt: string;
  updatedAt: string;
  statusChangedAt: string;
  tokenStatus?: "none" | "pending" | "paid";
  tokenAmountPaise?: number;
  tokenPaidAt?: string | null;
  leadScoreBase?: number | null;
  leadScoreFinal?: number | null;
  leadComboFlag?: string;
  leadTier?: string;
  leadSla?: string;
  leadScoreExplanation?: LeadScoreExplanation | null;
};

export type LeadScoreExplanation = {
  factors: { key: string; label: string; points: number }[];
  baseScore: number;
  finalScore: number;
  comboFlag: string;
  comboNote: string | null;
  tier: string;
  tierLabel: string;
  sla: string;
  inputs?: {
    budget: string;
    dest: string;
    persona: string;
    days_to_travel: number;
    flights_booked: boolean;
    pax_count: number;
  };
};

export type DealEvent = {
  id: string;
  dealId: string;
  eventType: string;
  fromStatus: string | null;
  toStatus: string | null;
  message: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export type DealCommunication = {
  id: string;
  dealId: string;
  channel: string;
  direction: string;
  note: string;
  createdAt: string;
};

export type DealWorkflowMeta = {
  statuses: string[];
  lossReasons: string[];
  defaultFirstTouchMinutes: number;
};

export type DealProposal = {
  id: string;
  dealId: string;
  version: number;
  quoteNumber?: string | null;
  title: string;
  summary: string;
  amountPaise: number;
  currency: string;
  status: string;
  bookingId: string | null;
  costPaise?: number | null;
  discountPercent?: number | null;
  marginPercent?: number | null;
  approvalStatus?: string;
  approvalNote?: string;
  frozenAt?: string | null;
  publicToken?: string | null;
  publicUrl?: string | null;
  expiresAt?: string | null;
  viewCount?: number;
  firstViewedAt?: string | null;
  lastViewedAt?: string | null;
  changeRequestAt?: string | null;
  changeRequestNote?: string;
  sentAt: string | null;
  acceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type QuoteApprovalRow = DealProposal & {
  contactName?: string;
  destinationLabel?: string;
  dealNumber?: number;
  assignedTo?: string;
};

export type DealPayment = {
  id: string;
  dealId: string;
  proposalId: string | null;
  amountPaise: number;
  currency: string;
  status: string;
  razorpayPaymentLinkId: string;
  paymentLinkUrl: string;
  paidAt: string | null;
  receiptNumber?: string;
  receiptFyYear?: number | null;
  createdAt: string;
  updatedAt: string;
};

export type TripOperationRecord = {
  id: string;
  opNumber: number;
  dealId: string;
  bookingId: string | null;
  status: string;
  assignedOps: string;
  contactName: string;
  destinationLabel: string;
  departureDate: string | null;
  travelers: number | null;
  handoverNotes: string;
  opsPipelineStatus?: string;
  tokenPaidPaise?: number;
  totalSellingPaise?: number;
  bookingConfirmedAt?: string | null;
  voucherGeneratedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  statusChangedAt: string;
};

export type TripOperationEvent = {
  id: string;
  tripOperationId: string;
  eventType: string;
  fromStatus: string | null;
  toStatus: string | null;
  message: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export type CrmQuoteOption = {
  id: string;
  quoteVersionId: string;
  optionCode: string;
  dealItineraryOptionId: string | null;
  bookingId: string;
  label: string;
  packageLabel: string;
  itineraryDayCount: number | null;
  amountPaise: number | null;
  costPaise: number | null;
  marginPercent?: number | null;
  sortOrder: number;
  isRecommended: boolean;
  createdAt: string;
};

export type CrmQuoteLineItem = {
  id: string;
  quoteVersionId: string;
  quoteOptionId: string | null;
  bookingId: string;
  sortOrder: number;
  dayNumber: number | null;
  activityKey: string;
  label: string;
  costPaise: number | null;
  sellPaise: number | null;
  marginPercent: number | null;
  createdAt: string;
};

export type CrmQuoteVersion = {
  id: string;
  quoteId: string;
  legacyProposalId: string | null;
  version: number;
  quoteNumber: string | null;
  title: string;
  summary: string;
  amountPaise: number;
  currency: string;
  costPaise?: number | null;
  discountPercent?: number | null;
  marginPercent?: number | null;
  approvalStatus?: string;
  approvalNote?: string;
  status: string;
  frozenAt?: string | null;
  sentAt: string | null;
  acceptedAt: string | null;
  publicToken?: string | null;
  expiresAt?: string | null;
  viewCount?: number;
  bookingId: string | null;
  createdAt: string;
  updatedAt: string;
};

export async function patchCrmQuoteOptionAmounts(
  dealId: string,
  options: { id: string; amountPaise?: number; costPaise?: number }[],
): Promise<CrmQuoteBundle> {
  return crmFetch<CrmQuoteBundle>(`/crm/v1/deals/${dealId}/quote/options`, {
    method: "PATCH",
    body: JSON.stringify({ options }),
  });
}

export type CrmPortalUpload = {
  id: string;
  dealId: string;
  documentType: string;
  originalFilename: string;
  status: string;
  reviewerNote: string;
  createdAt: string;
  ocrStatus?: string;
  ocrHint?: string;
};

export async function fetchCrmPortalUploads(dealId: string): Promise<CrmPortalUpload[]> {
  const data = await crmFetch<{ uploads: CrmPortalUpload[] }>(
    `/crm/v1/deals/${encodeURIComponent(dealId)}/portal-uploads`,
  );
  return data.uploads ?? [];
}

export async function resolveCrmPortalUpload(
  dealId: string,
  uploadId: string,
  body: { status: "accepted" | "rejected"; reviewerNote?: string },
): Promise<CrmPortalUpload> {
  const data = await crmFetch<{ upload: CrmPortalUpload }>(
    `/crm/v1/deals/${encodeURIComponent(dealId)}/portal-uploads/${encodeURIComponent(uploadId)}`,
    { method: "PATCH", body: JSON.stringify(body) },
  );
  return data.upload;
}

export type CrmQuoteBundle = {
  quote: {
    id: string;
    dealId: string;
    journeyId: string | null;
    travellerId: string | null;
    activeVersionId: string | null;
    createdAt: string;
    updatedAt: string;
  };
  versions: CrmQuoteVersion[];
  optionsByVersionId: Record<string, CrmQuoteOption[]>;
  activeVersion: CrmQuoteVersion | null;
  activeOptions: CrmQuoteOption[];
  lineItemsByVersionId?: Record<string, CrmQuoteLineItem[]>;
  activeLineItems?: CrmQuoteLineItem[];
  worstLineMarginPercent?: number | null;
};

export type DealItineraryOption = {
  id: string;
  dealId: string;
  bookingId: string;
  label: string;
  sortOrder: number;
  status: "DRAFT" | "SENT" | "SELECTED" | "ARCHIVED" | string;
  packageSlug: string;
  packageLabel: string;
  itineraryDayCount: number | null;
  firstSharedAt: string | null;
  lastSharedAt: string | null;
  shareToken: string | null;
  shareFinalizedAt: string | null;
  destinationName: string;
  bookingStatus: string;
  isPrimary: boolean;
  createdAt: string;
  updatedAt: string;
};

export type DealDetail = {
  deal: DealRecord;
  events: DealEvent[];
  communications: DealCommunication[];
  proposals: DealProposal[];
  payments: DealPayment[];
  tripOperation: TripOperationRecord | null;
  itineraryOptions?: DealItineraryOption[];
  crmQuote?: CrmQuoteBundle | null;
  allowedTransitions: string[];
};

export class CrmRequestError extends Error {
  duplicates?: CrmTravellerRecord[];
  status: number;
  constructor(message: string, status: number, duplicates?: CrmTravellerRecord[]) {
    super(message);
    this.status = status;
    this.duplicates = duplicates;
  }
}

async function crmFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAdminToken();
  if (!token) throw new Error("Not signed in.");

  const res = await fetch(`${API_BASE}/api/admin${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = typeof data.error === "string" ? data.error : "Request failed.";
    throw new CrmRequestError(
      msg,
      res.status,
      Array.isArray(data.duplicates) ? data.duplicates : undefined,
    );
  }
  return data as T;
}

export async function fetchDealWorkflow(): Promise<DealWorkflowMeta> {
  return crmFetch<DealWorkflowMeta>("/crm/workflow");
}

export type CrmAgentOption = {
  id: string;
  displayName: string;
  isTeamLead: boolean;
  isActive: boolean;
  sortOrder: number;
  maxActiveLeads?: number | null;
  autoAssignEnabled?: boolean;
  weight?: number;
  activeLoad?: number;
  atCapacity?: boolean;
};

export async function fetchCrmAgents(): Promise<CrmAgentOption[]> {
  const data = await crmFetch<{ agents: CrmAgentOption[] }>("/crm/agents");
  return data.agents ?? [];
}

export type CrmMeAgentRecord = CrmAgentOption & {
  shiftStart?: string;
  shiftEnd?: string;
  effectiveShiftStart?: string;
  effectiveShiftEnd?: string;
  effectiveTimezone?: string;
  timezone?: string;
  oooFrom?: string | null;
  oooTo?: string | null;
  backupAgentId?: string;
};

export async function fetchCrmMeAgent(): Promise<{
  agent: CrmMeAgentRecord;
}> {
  return crmFetch("/crm/v1/me/agent");
}

export async function patchCrmMeAgent(body: {
  shiftStart?: string;
  shiftEnd?: string;
  oooFrom?: string | null;
  oooTo?: string | null;
  backupAgentId?: string;
}): Promise<{ agent: CrmMeAgentRecord }> {
  return crmFetch("/crm/v1/me/agent", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export type CrmTravelerLookupHit = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  referralCode: string;
  balanceInr: number;
};

export async function createManualLead(payload: {
  contactName: string;
  contactEmail?: string;
  contactPhone: string;
  destinationLabel?: string;
  packageSlug?: string;
  travelStyle?: string;
  duration?: string;
  travelers?: number;
  departureDate?: string;
  notes?: string;
  appliedReferralCode?: string;
  manualSource?: string;
  assignedTo?: string;
  tripContext?: Record<string, unknown>;
  confirmDuplicate?: boolean;
  mergeIntoTravellerId?: string;
}): Promise<{ dealId: string; detail: DealDetail }> {
  return crmFetchWithMeta("/crm/deals", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function crmLookupTraveler(query: string): Promise<CrmTravelerLookupHit[]> {
  const params = new URLSearchParams({ q: query });
  const data = await crmFetch<{ travelers: CrmTravelerLookupHit[] }>(
    `/crm/travelers/lookup?${params}`,
  );
  return data.travelers;
}

export async function validateCrmReferralCode(code: string): Promise<{
  valid: boolean;
  referrer: { id: string; fullName: string; referralCode: string };
}> {
  const params = new URLSearchParams({ code });
  return crmFetch(`/crm/referrals/validate?${params}`);
}

export async function fetchLeadAttributionSummary(): Promise<LeadAttributionSummary> {
  return crmFetch<LeadAttributionSummary>("/crm/attribution/summary");
}

export type CrmCustomerDealHit = {
  id: string;
  dealNumber: number;
  status: string;
  sourceType: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  destinationLabel: string;
  createdAt: string;
  bookingId: string | null;
  attribution: LeadAttributionRecord;
};

export type CrmCustomerSearchHit = {
  key: string;
  userId: string | null;
  fullName: string;
  email: string;
  phone: string;
  referralCode: string;
  balanceInr: number | null;
  deals: CrmCustomerDealHit[];
};

export async function searchCrmCustomers(query: string): Promise<{
  query: string;
  customers: CrmCustomerSearchHit[];
  dealCount: number;
}> {
  const params = new URLSearchParams({ q: query });
  return crmFetch(`/crm/customers/search?${params}`);
}

export async function fetchDeals(filters?: {
  status?: string;
  q?: string;
  channel?: string;
}): Promise<DealRecord[]> {
  const params = new URLSearchParams();
  if (filters?.status) params.set("status", filters.status);
  if (filters?.q) params.set("q", filters.q);
  if (filters?.channel) params.set("channel", filters.channel);
  const qs = params.toString();
  const data = await crmFetch<{ deals: DealRecord[] }>(`/crm/deals${qs ? `?${qs}` : ""}`);
  return data.deals;
}

export type CrmQualificationProgress = {
  complete: number;
  total: number;
  missing: string[];
  fieldsComplete: boolean;
  scoreOk: boolean;
  readyToHandoff: boolean;
  qualifyThreshold: number;
};

export type CrmTravellerRecord = {
  id: string;
  legacyDealId: string | null;
  ownerId: string;
  name: string;
  phoneE164: string;
  email: string;
  stage: string;
  status: string;
  score: number | null;
  nextFollowUpAt: string | null;
  firstContactAt: string | null;
  destinationLabel: string;
  budgetBand?: string;
  departureDate?: string | null;
  travelersCount?: number | null;
  decisionMaker?: string;
  leadSource?: string;
  tripSummary: string;
  assignmentReason?: string;
  handoffStatus?: string;
  handoffToId?: string;
  handoffNote?: string;
  handoffSentAt?: string | null;
  slaWarningAt?: string | null;
  slaFirstTouchBreachedAt?: string | null;
  version: number;
  createdAt?: string | null;
  lastNote?: string | null;
  qualification?: CrmQualificationProgress;
};

export type CrmTaskRecord = {
  id: string;
  taskType: string;
  travellerId: string | null;
  travellerName?: string | null;
  journeyId?: string | null;
  journeyNumber?: string | null;
  ownerId: string;
  title: string;
  dueAt: string | null;
  status: string;
  priority?: string;
  reminder?: string;
  channel?: string;
  description?: string;
  completedAt?: string | null;
  createdAt: string | null;
};

export type CrmPipelineConfig = {
  stages: { id: string; label: string; statuses: string[] }[];
};

export type CrmLeadScoreWeights = {
  qualifyThreshold: number;
  budget: Record<string, number>;
  destination: Record<string, number>;
  persona: Record<string, number>;
  urgency: Record<string, number>;
  flightsBooked: number;
  pax4: number;
  pax3: number;
  tierHotMin: number;
  tierWarmMin: number;
};

export type CrmMyDayPayload = {
  scope: "me" | "team";
  crmRole: string;
  counts: {
    overdue: number;
    dueToday: number;
    untouched: number;
    noNextStep: number;
    tasksDoneToday: number;
    tasksDueToday: number;
  };
  followUpQueue: {
    overdue: CrmTravellerRecord[];
    dueToday: CrmTravellerRecord[];
    untouched: CrmTravellerRecord[];
  };
  noNextStep: CrmTravellerRecord[];
  tasksDueToday: CrmTaskRecord[];
  bookingsNeedYou: {
    tripOperationId: string;
    dealId: string;
    opNumber: string;
    contactName: string;
    destinationLabel: string;
    departureDate: string | null;
    reason: string;
  }[];
  taskProgress: { done: number; target?: number };
  lqe?: {
    qualifyThreshold: number;
    counts: {
      toQualify: number;
      readyHandoff: number;
      pendingHandoff: number;
    };
    toQualify: CrmTravellerRecord[];
    readyHandoff: CrmTravellerRecord[];
    pendingHandoff: CrmTravellerRecord[];
  } | null;
};

export type CrmTeamRecord = { id: string; name: string };

export type CrmActivityRecord = {
  id: string;
  channel: string;
  direction: string;
  outcome: string;
  reason: string;
  note: string;
  authorId: string;
  automated: boolean;
  statusBefore: unknown;
  statusAfter: unknown;
  createdAt: string | null;
};

export type CrmJourneyRecord = {
  id: string;
  journeyNumber: string;
  travellerId: string;
  legacyDealId: string | null;
  ownerId: string;
  destinationLabel: string;
  journeyStatus: string;
  departureDate: string | null;
  returnDate: string | null;
  createdAt: string | null;
};

export async function fetchCrmTeams(): Promise<CrmTeamRecord[]> {
  const data = await crmFetch<{ teams: CrmTeamRecord[] }>("/crm/v1/teams");
  return data.teams ?? [];
}

export async function checkTravellerDedupe(body: {
  phone?: string;
  email?: string;
  excludeId?: string;
}): Promise<CrmTravellerRecord[]> {
  const data = await crmFetch<{ duplicates: CrmTravellerRecord[] }>(
    "/crm/v1/travellers/dedupe-check",
    { method: "POST", body: JSON.stringify(body) },
  );
  return data.duplicates ?? [];
}

export async function fetchTravellersList(scope: "me" | "team" = "me"): Promise<CrmTravellerRecord[]> {
  const qs = scope === "team" ? "?scope=team" : "";
  const data = await crmFetch<{ travellers: CrmTravellerRecord[] }>(`/crm/v1/travellers${qs}`);
  return data.travellers ?? [];
}

export async function fetchTravellerActivities(travellerId: string): Promise<CrmActivityRecord[]> {
  const data = await crmFetch<{ activities: CrmActivityRecord[] }>(
    `/crm/v1/travellers/${encodeURIComponent(travellerId)}/activities`,
  );
  return data.activities ?? [];
}

export async function fetchTravellerJourneys(travellerId: string): Promise<CrmJourneyRecord[]> {
  const data = await crmFetch<{ journeys: CrmJourneyRecord[] }>(
    `/crm/v1/travellers/${encodeURIComponent(travellerId)}/journeys`,
  );
  return data.journeys ?? [];
}

export async function fetchJourneyById(journeyId: string): Promise<CrmJourneyRecord> {
  const data = await crmFetch<{ journey: CrmJourneyRecord }>(
    `/crm/v1/journeys/${encodeURIComponent(journeyId)}`,
  );
  return data.journey;
}

export type JourneyGateChecklistItem = {
  id: string;
  title: string;
  detail: string;
  state: "done" | "warn" | "blocked" | "pending" | "locked";
};

export type JourneyGatesPayload = {
  journey: CrmJourneyRecord;
  dealId?: string;
  gates: {
    ready: boolean;
    blockers: JourneyGateChecklistItem[];
    checklist: JourneyGateChecklistItem[];
  };
};

export async function fetchJourneyGates(journeyId: string): Promise<JourneyGatesPayload> {
  return crmFetch<JourneyGatesPayload>(`/crm/v1/journeys/${encodeURIComponent(journeyId)}/gates`);
}

export type JourneyHubFeedItem = {
  id: string;
  kind: string;
  at: string;
  title: string;
  body: string;
  meta?: Record<string, unknown>;
};

export async function fetchJourneyActivityFeed(journeyId: string): Promise<JourneyHubFeedItem[]> {
  const data = await crmFetch<{ items: JourneyHubFeedItem[] }>(
    `/crm/v1/journeys/${encodeURIComponent(journeyId)}/activity-feed`,
  );
  return data.items ?? [];
}

export async function fetchJourneyChangesFeed(journeyId: string): Promise<JourneyHubFeedItem[]> {
  const data = await crmFetch<{ items: JourneyHubFeedItem[] }>(
    `/crm/v1/journeys/${encodeURIComponent(journeyId)}/changes-feed`,
  );
  return data.items ?? [];
}

export async function fetchJourneyByDealId(dealId: string): Promise<CrmJourneyRecord | null> {
  try {
    const data = await crmFetch<{ journey: CrmJourneyRecord }>(
      `/crm/v1/journeys/by-deal/${encodeURIComponent(dealId)}`,
    );
    return data.journey;
  } catch (err) {
    if (err instanceof CrmRequestError && err.status === 404) return null;
    throw err;
  }
}

export async function fetchTravellerTasks(travellerId: string): Promise<CrmTaskRecord[]> {
  const data = await crmFetch<{ tasks: CrmTaskRecord[] }>(
    `/crm/v1/travellers/${encodeURIComponent(travellerId)}/tasks`,
  );
  return data.tasks ?? [];
}

export async function fetchTravellerById(travellerId: string): Promise<CrmTravellerRecord> {
  const data = await crmFetch<{ traveller: CrmTravellerRecord }>(
    `/crm/v1/travellers/${encodeURIComponent(travellerId)}`,
  );
  return data.traveller;
}

async function crmFetchWithMeta<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAdminToken();
  if (!token) throw new Error("Not signed in.");
  const res = await fetch(`${API_BASE}/api/admin${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = typeof data.error === "string" ? data.error : "Request failed.";
    throw new CrmRequestError(
      msg,
      res.status,
      Array.isArray(data.duplicates) ? data.duplicates : undefined,
    );
  }
  return data as T;
}

export async function fetchMyDay(scope: "me" | "team" = "me"): Promise<CrmMyDayPayload> {
  const qs = scope === "team" ? "?scope=team" : "";
  return crmFetch<CrmMyDayPayload>(`/crm/v1/my-day${qs}`);
}

export async function fetchTravellerForDeal(dealId: string): Promise<CrmTravellerRecord> {
  const data = await crmFetch<{ traveller: CrmTravellerRecord }>(
    `/crm/v1/deals/${encodeURIComponent(dealId)}/traveller`,
  );
  return data.traveller;
}

export async function postTravellerDisposition(
  travellerId: string,
  body: {
    channel: string;
    outcome: string;
    note?: string;
    reason?: string;
    nextFollowUpAt?: string;
    stage?: string;
    status?: string;
    version?: number;
    completeTaskId?: string;
    taskId?: string;
  },
): Promise<{ traveller: CrmTravellerRecord }> {
  const payload = { ...body, taskId: body.taskId ?? body.completeTaskId };
  return crmFetch(`/crm/v1/travellers/${travellerId}/disposition`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function patchTraveller(
  travellerId: string,
  body: Partial<CrmTravellerRecord> & {
    version?: number;
    travelersCount?: number | null;
    departureDate?: string | null;
  },
): Promise<{ traveller: CrmTravellerRecord }> {
  return crmFetch(`/crm/v1/travellers/${travellerId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function fetchCrmPipeline(): Promise<CrmPipelineConfig> {
  const data = await crmFetch<{ pipeline: CrmPipelineConfig }>("/crm/v1/pipeline");
  return data.pipeline;
}

export async function saveCrmPipeline(
  pipeline: CrmPipelineConfig,
): Promise<CrmPipelineConfig> {
  const data = await crmFetch<{ pipeline: CrmPipelineConfig }>("/crm/v1/pipeline", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pipeline }),
  });
  return data.pipeline;
}

export async function mergeTravellers(
  primaryId: string,
  duplicateTravellerId: string,
): Promise<{ traveller: CrmTravellerRecord }> {
  return crmFetch(`/crm/v1/travellers/${encodeURIComponent(primaryId)}/merge`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ duplicateTravellerId }),
  });
}

export async function createCrmTask(body: {
  taskType: string;
  title: string;
  dueAt?: string;
  priority?: string;
  travellerId?: string;
  journeyId?: string;
  channel?: string;
  description?: string;
  reminder?: string;
}): Promise<CrmTaskRecord> {
  const data = await crmFetch<{ task: CrmTaskRecord }>("/crm/v1/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return data.task;
}

export async function fetchCrmV1Tasks(filters?: {
  overdue?: boolean;
  status?: string;
  scope?: "me" | "team";
}): Promise<CrmTaskRecord[]> {
  const params = new URLSearchParams();
  if (filters?.overdue) params.set("overdue", "1");
  if (filters?.status) params.set("status", filters.status);
  if (filters?.scope) params.set("scope", filters.scope);
  const qs = params.toString();
  const data = await crmFetch<{ tasks: CrmTaskRecord[] }>(
    `/crm/v1/tasks${qs ? `?${qs}` : ""}`,
  );
  return data.tasks ?? [];
}

export async function completeCrmTask(
  taskId: string,
  disposition?: Partial<{
    channel: string;
    outcome: string;
    note: string;
    reason: string;
    nextFollowUpAt: string;
    status: string;
    version: number;
  }>,
): Promise<{ task: CrmTaskRecord; traveller?: CrmTravellerRecord }> {
  return crmFetch(`/crm/v1/tasks/${encodeURIComponent(taskId)}/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(disposition ?? {}),
  });
}

export async function cancelCrmTask(
  taskId: string,
  reason?: string,
): Promise<{ task: CrmTaskRecord }> {
  return crmFetch(`/crm/v1/tasks/${encodeURIComponent(taskId)}/cancel`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(reason ? { reason } : {}),
  });
}

export async function fetchLeadScoreWeights(): Promise<CrmLeadScoreWeights> {
  const data = await crmFetch<{ weights: CrmLeadScoreWeights }>("/crm/v1/settings/lead-score");
  return data.weights;
}

export async function saveLeadScoreWeights(
  weights: CrmLeadScoreWeights,
): Promise<CrmLeadScoreWeights> {
  const data = await crmFetch<{ weights: CrmLeadScoreWeights }>("/crm/v1/settings/lead-score", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ weights }),
  });
  return data.weights;
}

export async function rescoreAllTravellers(): Promise<{ updated: number }> {
  return crmFetch("/crm/v1/travellers/rescore", { method: "POST" });
}

export type CrmAutomationDefinition = {
  code: string;
  title: string;
  description: string;
  phase: string;
  stageGroup: string;
  scheduleKind: string;
  enabled: boolean;
  testMode: boolean;
  implementationStatus: string;
  config: Record<string, unknown>;
  updatedAt: string;
  lastRunAt: string | null;
  lastRunStatus: string | null;
  builder?: boolean;
};

export type CrmAutomationRun = {
  id: string;
  automationCode: string;
  idempotencyKey: string | null;
  triggerKind: string;
  status: string;
  result: Record<string, unknown> | null;
  errorMessage: string;
  startedAt: string;
  finishedAt: string | null;
  travellerId: string | null;
};

export async function fetchCrmAutomations(): Promise<CrmAutomationDefinition[]> {
  const data = await crmFetch<{ automations: CrmAutomationDefinition[] }>("/crm/v1/automations");
  return data.automations ?? [];
}

export async function patchCrmAutomation(
  code: string,
  patch: Partial<Pick<CrmAutomationDefinition, "enabled" | "testMode" | "config">>,
): Promise<CrmAutomationDefinition> {
  const data = await crmFetch<{ automation: CrmAutomationDefinition }>(
    `/crm/v1/automations/${encodeURIComponent(code)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    },
  );
  return data.automation;
}

export async function fetchCrmAutomationRuns(filters?: {
  code?: string;
  limit?: number;
}): Promise<{ runs: CrmAutomationRun[]; total: number }> {
  const params = new URLSearchParams();
  if (filters?.code) params.set("code", filters.code);
  if (filters?.limit) params.set("limit", String(filters.limit));
  const qs = params.toString();
  return crmFetch(`/crm/v1/automation-runs${qs ? `?${qs}` : ""}`);
}

export type CrmMessageTemplate = {
  code: string;
  channel: string;
  name: string;
  body: string;
  whatsappApproved: boolean;
  fallbackChannel: string;
  updatedAt: string | null;
};

export async function fetchCrmMessageTemplates(): Promise<CrmMessageTemplate[]> {
  const data = await crmFetch<{ templates: CrmMessageTemplate[] }>("/crm/v1/message-templates");
  return data.templates ?? [];
}

export async function saveCrmMessageTemplate(
  code: string,
  patch: Partial<Pick<CrmMessageTemplate, "body" | "whatsappApproved">>,
): Promise<CrmMessageTemplate> {
  const data = await crmFetch<{ template: CrmMessageTemplate }>(
    `/crm/v1/message-templates/${encodeURIComponent(code)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    },
  );
  return data.template;
}

export type CrmAutomationPause = {
  automationCode: string;
  scopeType: string;
  scopeId: string;
  pausedUntil: string | null;
  reason: string;
  createdAt: string | null;
};

export async function fetchCrmAutomationPauses(filters?: {
  code?: string;
  scopeType?: string;
  scopeId?: string;
}): Promise<CrmAutomationPause[]> {
  const params = new URLSearchParams();
  if (filters?.code) params.set("code", filters.code);
  if (filters?.scopeType) params.set("scopeType", filters.scopeType);
  if (filters?.scopeId) params.set("scopeId", filters.scopeId);
  const qs = params.toString();
  const data = await crmFetch<{ pauses: CrmAutomationPause[] }>(
    `/crm/v1/automation-pauses${qs ? `?${qs}` : ""}`,
  );
  return data.pauses ?? [];
}

export type CrmIntegrationsStatus = {
  channels: Record<
    string,
    {
      id: string;
      label: string;
      configured: boolean;
      mode: string;
      envKeys: string[];
      detail?: string;
      usedBy?: string[];
    }
  >;
  cron: { automationTickPath: string; secretConfigured: boolean };
  updatedAt: string;
};

export async function fetchCrmIntegrationsStatus(): Promise<CrmIntegrationsStatus> {
  return crmFetch("/crm/v1/integrations/status");
}

export async function deleteCrmAutomationPause(body: {
  automationCode: string;
  scopeType: string;
  scopeId: string;
}): Promise<{ ok: boolean }> {
  return crmFetch("/crm/v1/automation-pauses", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function createCrmAutomationPause(body: {
  automationCode: string;
  scopeType: "traveller" | "team" | "global";
  scopeId?: string;
  pausedUntil?: string | null;
  reason?: string;
}): Promise<{ ok: boolean }> {
  return crmFetch("/crm/v1/automation-pauses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export type CrmHandoffSuggest = {
  traveller: CrmTravellerRecord;
  suggested: { id: string; name: string } | null;
  suggestionReason: string;
  candidates: { id: string; name: string }[];
  qualification: CrmQualificationProgress;
};

export async function fetchHandoffSuggest(travellerId: string): Promise<CrmHandoffSuggest> {
  return crmFetch(`/crm/v1/travellers/${encodeURIComponent(travellerId)}/handoff/suggest`);
}

export async function initiateHandoff(
  travellerId: string,
  body: {
    toOwnerId?: string;
    handoffNote?: string;
    manualQualifyReason?: string;
    nextFollowUpAt?: string;
    version?: number;
  },
): Promise<{ traveller: CrmTravellerRecord }> {
  return crmFetch(`/crm/v1/travellers/${encodeURIComponent(travellerId)}/handoff`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function acceptHandoff(travellerId: string): Promise<{ traveller: CrmTravellerRecord }> {
  return crmFetch(`/crm/v1/travellers/${encodeURIComponent(travellerId)}/handoff/accept`, {
    method: "POST",
  });
}

export async function rejectHandoff(
  travellerId: string,
  body: { note?: string; rating?: number },
): Promise<{ traveller: CrmTravellerRecord }> {
  return crmFetch(`/crm/v1/travellers/${encodeURIComponent(travellerId)}/handoff/reject`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function fetchDealTasks(filters?: {
  assignedTo?: string;
  overdue?: boolean;
}): Promise<DealRecord[]> {
  const params = new URLSearchParams();
  if (filters?.assignedTo) params.set("assignedTo", filters.assignedTo);
  if (filters?.overdue) params.set("overdue", "true");
  const qs = params.toString();
  const data = await crmFetch<{ tasks: DealRecord[] }>(
    `/crm/deals/tasks${qs ? `?${qs}` : ""}`,
  );
  return data.tasks;
}

export async function fetchAtRiskDeals(): Promise<DealRecord[]> {
  const data = await crmFetch<{ deals: DealRecord[] }>("/crm/deals/at-risk");
  return data.deals;
}

export async function fetchOverdueTaskCount(assignedTo?: string): Promise<number> {
  const params = assignedTo ? `?assignedTo=${encodeURIComponent(assignedTo)}` : "";
  const data = await crmFetch<{ count: number }>(`/crm/deals/tasks/overdue-count${params}`);
  return data.count;
}

export async function fetchDealDetail(id: string): Promise<DealDetail> {
  return crmFetch<DealDetail>(`/crm/deals/${id}`);
}

export async function transitionDeal(
  id: string,
  payload: {
    toStatus: string;
    message?: string;
    nextFollowUpAt?: string;
    wakeUpDate?: string;
    snoozeNote?: string;
    lossReason?: string;
    disposition?: {
      channel: string;
      outcome: string;
      note?: string;
      reason?: string;
    };
  },
): Promise<DealDetail> {
  return crmFetch<DealDetail>(`/crm/deals/${id}/transition`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function logDealCommunication(
  id: string,
  payload: {
    channel: string;
    direction: string;
    note: string;
    nextFollowUpAt?: string;
  },
): Promise<DealDetail & { autoAdvanced?: boolean }> {
  return crmFetch(`/crm/deals/${id}/communications`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export type PatchDealPayload = {
  assignedTo?: string;
  nextFollowUpAt?: string;
  notes?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  destinationLabel?: string;
  packageSlug?: string;
  packageLabel?: string;
  travelStyle?: string;
  duration?: string;
  travelers?: number | null;
  departureDate?: string | null;
};

export async function patchDeal(
  id: string,
  payload: PatchDealPayload,
): Promise<{ deal: DealRecord; warnings?: string[] }> {
  return crmFetch<{ deal: DealRecord; warnings?: string[] }>(`/crm/deals/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function createDealItinerary(
  dealId: string,
  payload: {
    mode: "template" | "scratch" | "clone";
    packageSlug?: string;
    cloneFromBookingId?: string;
    walletApplyInr?: number;
    referralCode?: string;
    label?: string;
  },
): Promise<{ bookingId: string; detail: DealDetail }> {
  return crmFetch(`/crm/deals/${dealId}/itinerary`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function selectDealItineraryOption(
  dealId: string,
  optionId: string,
): Promise<DealDetail> {
  const data = await crmFetch<{ detail: DealDetail }>(
    `/crm/deals/${dealId}/itinerary-options/${optionId}/select`,
    { method: "POST", body: "{}" },
  );
  return data.detail;
}

export async function recordDealItineraryOptionShared(
  dealId: string,
  optionId: string,
): Promise<DealDetail> {
  const data = await crmFetch<{ detail: DealDetail }>(
    `/crm/deals/${dealId}/itinerary-options/${optionId}/shared`,
    { method: "POST", body: "{}" },
  );
  return data.detail;
}

export async function archiveDealItineraryOption(
  dealId: string,
  optionId: string,
): Promise<DealDetail> {
  const data = await crmFetch<{ detail: DealDetail }>(
    `/crm/deals/${dealId}/itinerary-options/${optionId}/archive`,
    { method: "POST", body: "{}" },
  );
  return data.detail;
}

export async function createDealProposal(
  dealId: string,
  payload: { title?: string; summary?: string; amountInr?: number; amountPaise?: number },
): Promise<DealDetail> {
  const data = await crmFetch<{ detail: DealDetail }>(`/crm/deals/${dealId}/proposals`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.detail;
}

export type CreateDealProposalRevisionResult = {
  proposal: DealProposal;
  sourceProposalId: string | null;
  detailNote?: string;
  detail: DealDetail;
};

export async function createDealProposalRevision(
  dealId: string,
  payload?: { summary?: string; title?: string; forceNew?: boolean },
): Promise<CreateDealProposalRevisionResult> {
  return crmFetch<CreateDealProposalRevisionResult>(`/crm/deals/${dealId}/proposals/revise`, {
    method: "POST",
    body: JSON.stringify(payload ?? {}),
  });
}

export type SendDealProposalResult = {
  detail: DealDetail;
  publicUrl?: string;
  publicToken?: string;
};

export async function sendDealProposal(
  dealId: string,
  proposalId: string,
): Promise<SendDealProposalResult> {
  return crmFetch<SendDealProposalResult>(`/crm/deals/${dealId}/proposals/${proposalId}/send`, {
    method: "POST",
    body: "{}",
  });
}

export async function acceptDealProposal(dealId: string, proposalId: string): Promise<DealDetail> {
  const data = await crmFetch<{ detail: DealDetail }>(
    `/crm/deals/${dealId}/proposals/${proposalId}/accept`,
    { method: "POST", body: "{}" },
  );
  return data.detail;
}

export async function patchDealProposalCommercial(
  dealId: string,
  proposalId: string,
  payload: {
    amountInr?: number;
    amountPaise?: number;
    costInr?: number;
    costPaise?: number;
    discountPercent?: number;
  },
): Promise<DealDetail> {
  const data = await crmFetch<{ detail: DealDetail }>(
    `/crm/deals/${dealId}/proposals/${proposalId}/commercial`,
    { method: "PATCH", body: JSON.stringify(payload) },
  );
  return data.detail;
}

export async function fetchQuoteApprovals(): Promise<QuoteApprovalRow[]> {
  const data = await crmFetch<{ approvals: QuoteApprovalRow[] }>("/crm/v1/quote-approvals");
  return data.approvals;
}

export async function resolveQuoteApproval(
  proposalId: string,
  payload: { decision: "approve" | "reject"; note?: string },
): Promise<DealProposal> {
  const data = await crmFetch<{ proposal: DealProposal }>(
    `/crm/v1/quote-approvals/${proposalId}/resolve`,
    { method: "POST", body: JSON.stringify(payload) },
  );
  return data.proposal;
}

export type CrmSlaTarget = {
  id: string;
  event: string;
  appliesTo: string;
  targetMinutes: number;
  warnMinutes: number;
  escalateTo: string;
};

export type CrmSlaConfig = {
  targets: CrmSlaTarget[];
  escalation: { autoReassignAfterTwoBreaches: boolean; businessHoursNote: string };
};

export async function fetchCrmSlaConfig(): Promise<CrmSlaConfig> {
  const data = await crmFetch<{ sla: CrmSlaConfig }>("/crm/v1/settings/sla");
  return data.sla;
}

export async function saveCrmSlaConfig(sla: CrmSlaConfig): Promise<CrmSlaConfig> {
  const data = await crmFetch<{ sla: CrmSlaConfig }>("/crm/v1/settings/sla", {
    method: "PATCH",
    body: JSON.stringify({ sla }),
  });
  return data.sla;
}

export async function createDealPaymentLink(
  dealId: string,
  payload: { proposalId?: string; amountInr?: number; amountPaise?: number },
): Promise<DealDetail> {
  const data = await crmFetch<{ detail: DealDetail }>(`/crm/deals/${dealId}/payments`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.detail;
}

export async function markDealPaymentPaid(dealId: string, paymentId: string): Promise<DealDetail> {
  const data = await crmFetch<{ detail: DealDetail }>(
    `/crm/deals/${dealId}/payments/${paymentId}/mark-paid`,
    { method: "POST", body: "{}" },
  );
  return data.detail;
}

export async function fetchTripOperations(status?: string): Promise<TripOperationRecord[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  const data = await crmFetch<{ tripOperations: TripOperationRecord[] }>(
    `/crm/trip-operations${qs}`,
  );
  return data.tripOperations;
}

export type OpsTask = {
  id: string;
  tripOperationId: string;
  taskType: string;
  title: string;
  status: string;
  dueAt: string | null;
  escalatedAt: string | null;
  assignedTo: string;
  notes: string;
  metadata: Record<string, unknown>;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OpsInstallment = {
  id: string;
  tripOperationId: string;
  dueDate: string;
  amountPaise: number;
  status: string;
  paymentMethod: string;
  paidAt: string | null;
  receiptNumber?: string;
  utrReference?: string;
  verificationStatus?: string;
};

export type JourneyPartnerLine = {
  id: string;
  journeyId: string;
  dealId: string | null;
  category: string;
  partnerName: string;
  amountPaise: number;
  status: string;
  voucherReadyAt: string | null;
  notes: string;
  sortOrder: number;
};

export type Fm6DocumentRules = {
  slug?: string;
  passportValidityMonthsAfterReturn?: number;
  requiredDocTypes?: string[];
  maskingNote?: string;
  retentionDays?: number;
  ruleSummary?: string;
};

export type OpsPipelineContext = {
  opsPipelineStatus: string;
  allowedOpsActions: string[];
  tokenPaidPaise: number;
  totalSellingPaise: number;
  dealId?: string;
  bookingConfirmedAt: string | null;
  voucherGeneratedAt: string | null;
  tasks: OpsTask[];
  installments: OpsInstallment[];
};

export async function fetchTripOperationDetail(id: string) {
  return crmFetch<{
    tripOperation: TripOperationRecord;
    events: TripOperationEvent[];
    allowedTransitions: string[];
    ops: OpsPipelineContext;
  }>(`/crm/trip-operations/${id}`);
}

export async function transitionTripOperation(
  id: string,
  payload: { toStatus: string; message?: string; assignedOps?: string },
) {
  return crmFetch<{
    tripOperation: TripOperationRecord;
    events: TripOperationEvent[];
    allowedTransitions: string[];
    ops: OpsPipelineContext;
  }>(`/crm/trip-operations/${id}/transition`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function runTripOpsAction(
  tripOperationId: string,
  action: string,
  body: Record<string, unknown> = {},
) {
  return crmFetch<{
    detail: Awaited<ReturnType<typeof fetchTripOperationDetail>>;
    ops: OpsPipelineContext;
  }>(`/crm/trip-operations/${tripOperationId}/ops-action`, {
    method: "POST",
    body: JSON.stringify({ action, ...body }),
  });
}

export async function fetchOpsTasks(filters?: {
  tripOperationId?: string;
  overdue?: boolean;
}): Promise<OpsTask[]> {
  const params = new URLSearchParams();
  if (filters?.tripOperationId) params.set("tripOperationId", filters.tripOperationId);
  if (filters?.overdue) params.set("overdue", "true");
  const qs = params.toString();
  const data = await crmFetch<{ tasks: OpsTask[] }>(`/crm/ops-tasks${qs ? `?${qs}` : ""}`);
  return data.tasks;
}

export async function completeOpsTask(taskId: string, notes?: string) {
  return crmFetch<{ task: OpsTask }>(`/crm/ops-tasks/${taskId}/complete`, {
    method: "POST",
    body: JSON.stringify({ notes }),
  });
}

export async function addOpsInstallment(
  tripOperationId: string,
  payload: { dueDate: string; amountInr: number },
) {
  return crmFetch<{ installment: OpsInstallment }>(
    `/crm/trip-operations/${tripOperationId}/installments`,
    { method: "POST", body: JSON.stringify(payload) },
  );
}

export async function markOpsInstallmentPaid(
  installmentId: string,
  paymentMethod: string,
  utrReference?: string,
) {
  return crmFetch<{ installment: OpsInstallment }>(
    `/crm/ops-installments/${installmentId}/mark-paid`,
    {
      method: "POST",
      body: JSON.stringify({ paymentMethod, utrReference }),
    },
  );
}

export async function verifyOpsInstallmentBankTransfer(
  installmentId: string,
  utrReference?: string,
) {
  return crmFetch<{ installment: OpsInstallment }>(
    `/crm/ops-installments/${installmentId}/verify-bank-transfer`,
    { method: "POST", body: JSON.stringify({ utrReference }) },
  );
}

export async function fetchJourneyPartnerLines(journeyId: string) {
  const data = await crmFetch<{ lines: JourneyPartnerLine[] }>(
    `/crm/v1/journeys/${encodeURIComponent(journeyId)}/partner-lines`,
  );
  return data.lines ?? [];
}

export async function patchJourneyPartnerLine(
  journeyId: string,
  lineId: string,
  body: Partial<Pick<JourneyPartnerLine, "status" | "partnerName" | "amountPaise" | "notes">>,
) {
  return crmFetch<{ line: JourneyPartnerLine }>(
    `/crm/v1/journeys/${encodeURIComponent(journeyId)}/partner-lines/${encodeURIComponent(lineId)}`,
    { method: "PATCH", body: JSON.stringify(body) },
  );
}

export async function fetchDealDocumentRules(dealId: string) {
  const data = await crmFetch<{ rules: Fm6DocumentRules }>(
    `/crm/v1/deals/${encodeURIComponent(dealId)}/document-rules`,
  );
  return data.rules;
}

export type CrmReportsDashboard = {
  variant: string;
  computedAt: string;
  staleAfterMs: number;
  kpis: {
    overdue: number;
    dueToday: number;
    openDeals: number;
    won: number;
    lost: number;
    quoteActive: number;
    bookingsNeedYou: number;
    slaHitRatePct: number | null;
    slaBreached: number;
    teSales?: {
      newFromQualificationToday: number;
      quotesToSend: number;
      awaitingReply: number;
      changesRequested: number;
    };
  };
  funnel: {
    stages: { stage: string; status: string; count: number }[];
    outcomes: { outcome: string; count: number }[];
    days: number;
  };
  team: {
    username: string;
    displayName: string;
    openLeads: number;
    xp: number;
    level: number;
    tasksDoneToday: number;
  }[];
  lqe?: CrmMyDayPayload["lqe"];
  tasksToday?: CrmMyDayPayload["counts"];
  managerKpis?: {
    qualifiedRatePct: number | null;
    winRatePct: number | null;
    avgFirstResponseMin: number | null;
    followUpsOnTimePct: number | null;
    revenueBookedInr: number;
    revenueBookedLabel: string;
    revenueJourneyCount: number;
  };
  adminOps?: {
    managerKpis?: {
      qualifiedRatePct: number | null;
      winRatePct: number | null;
      avgFirstResponseMin: number | null;
      followUpsOnTimePct: number | null;
      revenueBookedInr: number;
      revenueBookedLabel: string;
      revenueJourneyCount: number;
    };
    qualifyThreshold: number;
    newLeadsToday: number;
    routedBelowThreshold: number;
    routedAtOrAbove: number;
    avgLeadScore: number | null;
    unassignedOpen: number;
    slaBreachesToday: number;
    activeCrmUsers: number;
    totalCrmUsers: number;
    atCapacityCount: number;
    capacityCapturedAt: string | null;
    capacity: {
      agentId: string;
      displayName: string;
      crmRole: string;
      load: number;
      max: number | null;
      atCapacity: boolean;
    }[];
    assignmentRules?: {
      ruleLabel: string;
      matched: number;
      avgAssignLabel: string;
      waiting: number;
    }[];
  };
  teamLeadOps?: {
    items: { kind: string; title: string; detail: string; href: string }[];
    quoteApprovalsPending?: number;
    kpis?: {
      quoteLate24h: number;
      overdueFollowUps: number;
      bankVerifyPending: number;
      recoveryQueue: number;
      rewardsPending?: number;
    };
  };
};

export type CrmRewardRedemption = {
  id: string;
  username: string;
  displayName: string;
  rewardId: string;
  rewardTitle: string;
  xpSpent: number;
  status: string;
  adminNote: string;
  fulfilledBy: string | null;
  fulfilledAt: string | null;
  createdAt: string;
};

export async function fetchRewardRedemptions(status = "requested") {
  const params = new URLSearchParams({ status });
  const data = await crmFetch<{ redemptions: CrmRewardRedemption[] }>(
    `/crm/v1/rewards/redemptions?${params}`,
  );
  return data.redemptions;
}

export async function patchRewardRedemption(
  id: string,
  body: { status: "fulfilled" | "cancelled"; adminNote?: string },
) {
  return crmFetch<{ redemption: Record<string, unknown> }>(`/crm/v1/rewards/redemptions/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function fetchCrmReportsDashboard(opts?: {
  scope?: "me" | "team";
  variant?: string;
}): Promise<CrmReportsDashboard> {
  const params = new URLSearchParams();
  if (opts?.scope === "team") params.set("scope", "team");
  if (opts?.variant) params.set("variant", opts.variant);
  const qs = params.toString();
  return crmFetch<CrmReportsDashboard>(`/crm/v1/reports/dashboard${qs ? `?${qs}` : ""}`);
}

export type CrmGamificationProfile = {
  username: string;
  totalXp: number;
  level: number;
  xpToNextLevel: number;
  streakDays: number;
  streakPausedUntil: string | null;
  recentEvents: { eventType: string; points: number; referenceId: string; createdAt: string }[];
  leaderboardRank: number | null;
};

export type CrmIncentiveSummary = {
  username: string;
  earnedMonthInr: number;
  waitingTravelInr: number;
  pendingInr: number;
  accruals: {
    id: string;
    amountInr: number;
    marginInr: number;
    status: string;
    journeyId: string | null;
    note: string;
    createdAt: string;
  }[];
};

export async function fetchCrmMeGamification(): Promise<{
  gamification: CrmGamificationProfile;
  incentives: CrmIncentiveSummary;
  rewards?: {
    id: string;
    title: string;
    description?: string;
    xpCost: number;
    active?: boolean;
  }[];
}> {
  return crmFetch(`/crm/v1/me/gamification`);
}

export async function redeemCrmReward(rewardId: string) {
  return crmFetch<{ redemption: { id: string; title: string; xpSpent: number }; totalXp: number }>(
    `/crm/v1/me/rewards/redeem`,
    { method: "POST", body: JSON.stringify({ rewardId }) },
  );
}

export async function fetchCrmXpLeaderboard(scope?: "team") {
  const qs = scope === "team" ? "?scope=team" : "";
  const data = await crmFetch<{
    leaderboard: {
      rank: number;
      username: string;
      displayName: string;
      totalXp: number;
      level: number;
      streakDays: number;
    }[];
  }>(`/crm/v1/gamification/leaderboard${qs}`);
  return data.leaderboard;
}

export async function fetchGamificationRules() {
  const data = await crmFetch<{ rules: Record<string, unknown> }>(`/crm/v1/settings/gamification`);
  return data.rules;
}

export async function patchGamificationRules(body: Record<string, unknown>) {
  return crmFetch<{ rules: Record<string, unknown> }>(`/crm/v1/settings/gamification`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export type CrmIncentivePlan = {
  id: string;
  name: string;
  status: string;
  planType: string;
  config: Record<string, unknown>;
};

export type IncentiveAcceptanceFixture = {
  persona: string;
  employmentType?: string;
  totalMarginInr: number;
  expectedEarnedInr: number;
  computedEarnedInr: number;
  pass: boolean;
  journeys: { journeyNumber: string; marginInr: number; leadSource: string }[];
};

export type IncentiveAcceptanceResult = {
  meera: IncentiveAcceptanceFixture;
  kabir: IncentiveAcceptanceFixture;
  allPass: boolean;
};

export async function fetchIncentiveAcceptance() {
  return crmFetch<IncentiveAcceptanceResult>(`/crm/v1/settings/incentives/acceptance`);
}

export async function fetchIncentiveAdminSummary() {
  return crmFetch<{
    forecastInr: number;
    earnedInr: number;
    waitingTravelInr: number;
    planCount: number;
    plans: CrmIncentivePlan[];
  }>(`/crm/v1/settings/incentive-plans`);
}

export async function fetchIncentivePlan(planId: string) {
  const data = await crmFetch<{ plan: CrmIncentivePlan }>(
    `/crm/v1/settings/incentive-plans/${encodeURIComponent(planId)}`,
  );
  return data.plan;
}

export async function patchIncentivePlan(planId: string, body: Partial<CrmIncentivePlan>) {
  return crmFetch<{ plan: CrmIncentivePlan }>(
    `/crm/v1/settings/incentive-plans/${encodeURIComponent(planId)}`,
    { method: "PATCH", body: JSON.stringify(body) },
  );
}

export async function fetchPartnerDirectory(category?: string) {
  const qs = category ? `?category=${encodeURIComponent(category)}` : "";
  const data = await crmFetch<{
    lines: (JourneyPartnerLine & { journeyNumber?: string; travellerName?: string })[];
  }>(`/crm/v1/partners/directory${qs}`);
  return data.lines;
}

export type CrmPartnerRosterEntry = {
  id: string;
  name: string;
  category: string;
  destinationLabel: string;
  contactName: string;
  email: string;
  phone: string;
  contractStatus: string;
  rating: number | null;
  notes: string;
  active: boolean;
};

export async function fetchPartnerRoster(category?: string) {
  const qs = category ? `?category=${encodeURIComponent(category)}` : "";
  const data = await crmFetch<{ partners: CrmPartnerRosterEntry[] }>(`/crm/v1/partners/roster${qs}`);
  return data.partners;
}

export async function createPartnerRoster(body: {
  name: string;
  category: string;
  destinationLabel?: string;
  contactName?: string;
  email?: string;
  phone?: string;
  notes?: string;
}) {
  return crmFetch<{ partner: CrmPartnerRosterEntry }>(`/crm/v1/partners/roster`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export type JourneyFeedback = {
  journeyId: string;
  nps: number | null;
  summary: string;
  ratings: Record<string, unknown>;
  nextTripInterest: string;
  source: string;
  capturedAt: string | null;
};

export type JourneyChangeRequest = {
  id: string;
  journeyId: string;
  kind: string;
  status: string;
  title: string;
  body: string;
  createdBy: string;
  createdAt: string;
};

export async function fetchJourneyPostTrip(journeyId: string) {
  return crmFetch<{
    journey: CrmJourneyRecord;
    feedback: JourneyFeedback | null;
    changes: JourneyChangeRequest[];
  }>(`/crm/v1/journeys/${encodeURIComponent(journeyId)}/post-trip`);
}

export async function saveJourneyFeedback(
  journeyId: string,
  body: {
    nps?: number | null;
    summary?: string;
    nextTripInterest?: string;
    ratings?: Record<string, unknown>;
    source?: string;
  },
) {
  return crmFetch<{ feedback: JourneyFeedback }>(
    `/crm/v1/journeys/${encodeURIComponent(journeyId)}/feedback`,
    { method: "PUT", body: JSON.stringify(body) },
  );
}

export async function closeJourney(journeyId: string) {
  return crmFetch<{ journey: CrmJourneyRecord }>(
    `/crm/v1/journeys/${encodeURIComponent(journeyId)}/close`,
    { method: "POST", body: "{}" },
  );
}

export async function fetchJourneyChangeRequests(journeyId: string) {
  const data = await crmFetch<{ changes: JourneyChangeRequest[] }>(
    `/crm/v1/journeys/${encodeURIComponent(journeyId)}/change-requests`,
  );
  return data.changes ?? [];
}

export async function createJourneyChangeRequest(
  journeyId: string,
  body: { kind: string; title?: string; body?: string },
) {
  return crmFetch<{ change: JourneyChangeRequest }>(
    `/crm/v1/journeys/${encodeURIComponent(journeyId)}/change-requests`,
    { method: "POST", body: JSON.stringify(body) },
  );
}

export async function patchJourneyChangeRequest(changeId: string, body: { status?: string }) {
  return crmFetch<{ change: JourneyChangeRequest }>(
    `/crm/v1/journey-change-requests/${encodeURIComponent(changeId)}`,
    { method: "PATCH", body: JSON.stringify(body) },
  );
}

export async function bulkPatchTravellers(body: {
  travellerIds: string[];
  action: "assign" | "follow_up" | "status";
  ownerId?: string;
  nextFollowUpAt?: string;
  stage?: string;
  status?: string;
}) {
  return crmFetch<{ ok: number; failed: number; results: { id: string; ok: boolean; error?: string }[] }>(
    `/crm/v1/travellers/bulk`,
    { method: "POST", body: JSON.stringify(body) },
  );
}

export async function proposeIncentivePlanLive(planId: string, config?: Record<string, unknown>) {
  return crmFetch<{ approvalId: string; status: string }>(
    `/crm/v1/settings/incentive-plans/${encodeURIComponent(planId)}/propose-live`,
    { method: "POST", body: JSON.stringify({ config }) },
  );
}

export async function approveIncentivePlan(approvalId: string) {
  return crmFetch<{ plan: CrmIncentivePlan }>(
    `/crm/v1/settings/incentive-approvals/${encodeURIComponent(approvalId)}/approve`,
    { method: "POST", body: "{}" },
  );
}

export async function downloadIncentivePayrollCsv(month?: string) {
  const token = getAdminToken();
  if (!token) throw new Error("Not signed in.");
  const qs = month ? `?month=${encodeURIComponent(month)}` : "";
  const res = await fetch(`${API_BASE}/api/admin/crm/v1/settings/incentives/payroll-export${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Export failed.");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `incentive-payroll-${month ?? "current"}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export type DeparturesBoardRow = {
  opId: string;
  dealId: string | null;
  journeyId: string | null;
  journeyNumber: string | null;
  contactName: string;
  destinationLabel: string;
  assignedOps: string;
  departureDate: string | null;
  returnDate: string | null;
  status: string;
  travelers: number | null;
  daysUntilDeparture: number | null;
  gateLabel: string;
  gateTone: "ok" | "warn" | "danger" | "muted";
  openIssues: number;
  nextTouchpoint?: string;
  whereToday?: string;
  checkIn?: { label: string; tone: "danger" | "ok" | "muted" };
};

export type TripIssueRecord = {
  id: string;
  issueNumber: string;
  journeyId: string;
  category: string;
  severity: string;
  title: string;
  description: string;
  reportedVia: string;
  partnerName: string;
  status: string;
  ownerId: string;
  resolution: string;
  timeline: { at: string; time?: string; actorId: string; note: string }[];
  slaDueAt: string | null;
  slaMet: boolean | null;
  journeyNumber?: string | null;
  travellerName?: string | null;
  destinationLabel?: string | null;
};

export type DeparturesBoardPayload = {
  kpis: {
    departingSoon: number;
    departingReady: number;
    departingBlocked: number;
    travellingNow: number;
    travellingCheckedInToday?: number;
    openIssues: number;
    nextIssueSlaDueAt: string | null;
    feedbackDue: number;
  };
  departingSoon: DeparturesBoardRow[];
  travellingNow: DeparturesBoardRow[];
  postTrip: DeparturesBoardRow[];
  openIssues: TripIssueRecord[];
  featuredIssue: TripIssueRecord | null;
};

export async function fetchDeparturesBoard() {
  return crmFetch<DeparturesBoardPayload>("/crm/v1/departures/board");
}

export async function fetchTripIssues(params?: {
  journeyId?: string;
  openOnly?: boolean;
}) {
  const qs = new URLSearchParams();
  if (params?.journeyId) qs.set("journeyId", params.journeyId);
  if (params?.openOnly) qs.set("openOnly", "1");
  const tail = qs.toString() ? `?${qs}` : "";
  const data = await crmFetch<{ issues: TripIssueRecord[] }>(`/crm/v1/trip-issues${tail}`);
  return data.issues ?? [];
}

export async function createTripIssue(body: {
  journeyId?: string;
  dealId?: string;
  category: string;
  severity: string;
  description: string;
  title?: string;
  reportedVia?: string;
  partnerName?: string;
}) {
  return crmFetch<{ issue: TripIssueRecord }>("/crm/v1/trip-issues", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function patchTripIssue(
  issueId: string,
  body: { status?: string; resolution?: string; note?: string },
) {
  return crmFetch<{ issue: TripIssueRecord }>(
    `/crm/v1/trip-issues/${encodeURIComponent(issueId)}`,
    { method: "PATCH", body: JSON.stringify(body) },
  );
}

export type CoTravellerRecord = {
  id?: string;
  displayName: string;
  relationship?: string;
  phone?: string;
  passportName?: string;
  dateOfBirth?: string | null;
};

export async function fetchCoTravellers(journeyId: string) {
  const data = await crmFetch<{ coTravellers: CoTravellerRecord[] }>(
    `/crm/v1/journeys/${encodeURIComponent(journeyId)}/co-travellers`,
  );
  return data.coTravellers ?? [];
}

export async function saveCoTravellers(journeyId: string, coTravellers: CoTravellerRecord[]) {
  return crmFetch<{ coTravellers: CoTravellerRecord[] }>(
    `/crm/v1/journeys/${encodeURIComponent(journeyId)}/co-travellers`,
    { method: "PUT", body: JSON.stringify({ coTravellers }) },
  );
}

export type CrmHolidayEntry = {
  date: string;
  name: string;
  mode: "closed" | "skeleton";
  skeletonCount?: number;
};

export type CrmBusinessHoursConfig = {
  timezone: string;
  officeHours: { id: string; label: string; days: number[]; start: string; end: string }[];
  weekendClosedDays: number[];
  slaBusinessHoursOnly: boolean;
  travellingIgnoresHours: boolean;
  skipClosedDaysForDueDates: boolean;
  quietHours: { start: string; end: string; travellerLocal: boolean };
  holidays: CrmHolidayEntry[];
};

export async function fetchCrmBusinessHours() {
  const data = await crmFetch<{ hours: CrmBusinessHoursConfig }>("/crm/v1/settings/hours");
  return data.hours;
}

export async function saveCrmBusinessHours(hours: CrmBusinessHoursConfig) {
  const data = await crmFetch<{ hours: CrmBusinessHoursConfig }>("/crm/v1/settings/hours", {
    method: "PATCH",
    body: JSON.stringify({ hours }),
  });
  return data.hours;
}

export type CrmOpsPolicies = {
  paymentSchedule: {
    depositPct: number;
    priceHoldHours: number;
    balanceDueDaysBeforeDeparture: number;
    fullPaymentWithinDays: number;
    tcsPct: number;
    bankVerifyHours: number;
    installmentOffsetsDays: number[];
  };
  approvalLimits: {
    maxDiscountPctTe: number;
    minMarginWithoutApprovalPct: number;
    refundAdminAboveInr: number;
    amendmentTlBelowMarginPct: number;
  };
  cancellationTiers: {
    minDaysBefore: number;
    feePct: number;
    creditPct: number;
    creditBonusPct: number;
  }[];
  reviewsReferrals: {
    publicReviewMinNps: number;
    recoveryCallMaxNps: number;
    referralCreditInr: number;
    referralPaidOn: string;
  };
  versionNote: string;
};

export async function fetchCrmOpsPolicies() {
  const data = await crmFetch<{ policies: CrmOpsPolicies }>("/crm/v1/settings/policies");
  return data.policies;
}

export async function saveCrmOpsPolicies(policies: CrmOpsPolicies) {
  const data = await crmFetch<{ policies: CrmOpsPolicies }>("/crm/v1/settings/policies", {
    method: "PATCH",
    body: JSON.stringify({ policies }),
  });
  return data.policies;
}

export type CrmLeaveAdminConfig = {
  minNoticeDays: number;
  requireHandoffPreview: boolean;
  pauseGamificationStreaks: boolean;
  onCallFallback: string;
  autoApproveHalfDay: boolean;
};

export async function fetchCrmLeaveAdmin() {
  const data = await crmFetch<{ leave: CrmLeaveAdminConfig }>("/crm/v1/settings/leave");
  return data.leave;
}

export async function saveCrmLeaveAdmin(leave: CrmLeaveAdminConfig) {
  const data = await crmFetch<{ leave: CrmLeaveAdminConfig }>("/crm/v1/settings/leave", {
    method: "PATCH",
    body: JSON.stringify({ leave }),
  });
  return data.leave;
}

export type CrmLeaveRosterEntry = {
  agentId: string;
  displayName: string;
  oooFrom: string | null;
  oooTo: string | null;
  backupAgentId: string | null;
};

export async function fetchCrmLeaveRoster(horizonDays = 21) {
  const data = await crmFetch<{ horizonDays: number; entries: CrmLeaveRosterEntry[] }>(
    `/crm/v1/settings/leave/roster?horizonDays=${encodeURIComponent(String(horizonDays))}`,
  );
  return data;
}

export type LeadImportFieldDef = {
  key: string;
  label: string;
  required: boolean;
  hint?: string;
};

export type LeadImportParseResult = {
  columns: string[];
  rows: Record<string, string>[];
  totalRows: number;
  truncated?: boolean;
  suggestedMapping: Record<string, string>;
  fields: LeadImportFieldDef[];
};

export type LeadImportRunResult = {
  summary: { total: number; created: number; skipped: number; failed: number };
  results: {
    row: number;
    status: string;
    dealId?: string;
    error?: string;
    reason?: string;
  }[];
};

export async function fetchLeadImportFields(): Promise<LeadImportFieldDef[]> {
  const data = await crmFetch<{ fields: LeadImportFieldDef[] }>("/crm/v1/leads/import/fields");
  return data.fields;
}

export async function parseLeadImportFile(
  file: File,
): Promise<LeadImportParseResult> {
  const token = getAdminToken();
  if (!token) throw new Error("Not signed in.");
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/api/admin/crm/v1/leads/import/parse`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "Could not parse file.");
  }
  return data as LeadImportParseResult;
}

export async function parseLeadImportGoogleSheet(
  googleSheetUrl: string,
): Promise<LeadImportParseResult> {
  const token = getAdminToken();
  if (!token) throw new Error("Not signed in.");
  const form = new FormData();
  form.append("googleSheetUrl", googleSheetUrl.trim());
  const res = await fetch(`${API_BASE}/api/admin/crm/v1/leads/import/parse`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "Could not load Google Sheet.");
  }
  return data as LeadImportParseResult;
}

export async function runLeadImport(payload: {
  rows: Record<string, string>[];
  mapping: Record<string, string>;
  defaults?: Record<string, string>;
  duplicatePolicy?: "skip" | "create";
}): Promise<LeadImportRunResult> {
  return crmFetch<LeadImportRunResult>("/crm/v1/leads/import/run", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

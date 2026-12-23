# Ternigo CRM v1 — work completed to date

**As-of:** 2026-12-14 (post production deploy)  
**Purpose:** Stakeholder-ready inventory of **what is built and live** (backend, staff UI, traveller portal, automations, quotes, journey hub, reporting, gamification, incentives, admin).  
**Send to leadership / product:** [CRM_V1_PRODUCT_HANDOVER.md](./CRM_V1_PRODUCT_HANDOVER.md) (non-technical)  
**Engineering checklist:** [CRM_V1_IMPLEMENTATION_STATUS.md](./CRM_V1_IMPLEMENTATION_STATUS.md) · **PRD gap plan:** [CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md](./CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md)

**Rough PRD coverage:** **~74–78%** of full v1 PRD · **Phases 0–4:** **complete** · **Phases 5–9:** **MVP live** (not full PRD depth on every screen)

### Executive snapshot (for stakeholders)

| | |
|--|--|
| **Staff CRM** | https://www.ternigo.in/admin/crm |
| **Traveller trip portal** | https://www.ternigo.in/trips/portal/`[dealId]` (pay, upload docs, itinerary, travel kit, daily check-in) |
| **Public quote page** | https://www.ternigo.in/q/`[token]` (compare options, accept, change request) |
| **Production API** | https://terningo-api-one.vercel.app · health `database: connected` |
| **Last prod deploy** | 2026-12-14 — API `dpl_6PppGH1tbevPDYACc6sxXXfPea3p` · Web `dpl_FiGgoPAGGouj6M3NJ8qExUjo4vMC` |

**You can use today:** My Day, leads/board/tasks, LQE qualify & handoff, automations (77-ID catalogue, most trip/quote/journey rules live on cron), full quote send + Q6 approval + Q3 public page, journey hub (payments/docs/partners/gates), bookings & departures, **role dashboards R1–R4**, performance & incentives admin, partner roster (FM3), portal OCR hints, flight schedule webhook (E9).

**Still partial vs full PRD:** four **design-only** screens (Q0, L0, G3, FM7); pixel pass on some filters; **deal requests** co-primary for itinerary/Razorpay; optional flight API poll + prod WhatsApp keys.

Phase definitions match [CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md](./CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md) §8 (PRD §18 build order).

---

## PRD phases — definitions & status

| Phase | Name | Goal (what “done” means) | Exit criteria (how we know) | Status in repo |
|-------|------|---------------------------|-----------------------------|----------------|
| **0** | **Foundations** | CRM skeleton: roles, Traveller + Journey data model, audit trail, staff shell, shared forms | Admin invites user with CRM role; create traveller with phone dedupe; journey linked; audit on update | **✅ Complete** |
| **1** | **Leads pipeline** | No dead ends on leads: disposition on every move, LQE + Travel Expert paths, tasks, My Day | Disposition required on transitions; dedupe/merge; assignment reason; LQE 6/6 handoff; B3/B7 jobs | **✅ Complete** (deal `/requests` still co-primary) |
| **2** | **Automation engine** | One engine runs configured automations instead of one-off crons; P1 intake/qualification set live | Auto-reply p95 &lt;60s; run on traveller timeline; idempotent intake; AU1/AU3/AU4 | **✅ Complete** — **C1–C10, D*, E*, F*, G/H/I** handlers **live (MVP)** on engine + cron tick |
| **3** | **Quotes** | Full quote lifecycle: options, send, traveller page, change requests, margin approval | Send freezes version; bad accept blocked; Q6 before send; Q3 link + C automations | **✅ Complete** — CRM writes (`crmQuoteWrites`) · line items · legacy `deal_proposals` mirror for payments FK |
| **4** | **Journey + portal** | Post-booking: gates, payments schedule, documents, partners, **traveller trip portal** | Ready-to-travel gate enforced; T-n payments; portal pay + upload; D/E/F automations | **✅ Complete** — FY `RC-####` · bank verify · FM3 ledger · FM6 rules · D3/D5/E1/F2 · L5 mobile tabs |
| **5** | **Post-trip & changes** | Departures, on-trip issues, feedback, amendments & cancellation after booking | L6–L8 screens + amendment/cancel rules; G/H automations | **✅ MVP live** — L6 board + check-in chips · L7 post-trip · L8 changes · FM4 issues · H-series live |
| **6** | **Dashboards & reports** | Manager/LQE/TE dashboards and funnel reports | R1–R4 live; tiles fresh &lt;5m; I-series internal automations | **✅ MVP live** — R1–R4 dashboards + reports hub · funnel bars · assign audit KPIs |
| **7** | **Gamification** | XP, levels, missions, leaderboards (no money on leaderboard) | G1–G5 UI; G4 rules; leave pauses streaks | **✅ MVP live** — XP on disposition/tasks · G1/G2 performance · G4 admin · leaderboard strip · G5 rewards queue |
| **8** | **Incentives** | Payout plans, earnings views for salaried + PT experts | G6/G7 admin; payroll export; §18 acceptance examples | **✅ MVP live** — G6/G7 · accrual on CLOSED_WON · payroll CSV · **§18 Meera/Kabir smoke** |
| **9** | **Admin polish + P2** | Remaining settings (hours, leave, policies, integrations); P2 automations & nice-to-haves | Full A*/AU*; holiday calendar; OCR, rewards, etc. | **✅ MVP+** — AU6–AU10 UIs · **portal OCR** · **E9 flight webhook** · AU2 step builder · P2 automations hub |

### Phase map (product language)

| Phase | User-visible theme |
|-------|-------------------|
| 0 | “We can log in, see CRM, and store travellers/journeys properly.” |
| 1 | “Experts live in My Day; every call ends in a disposition; LQE can qualify and hand off.” |
| 2 | “The product runs follow-up rules itself; admins see what ran and can pause.” |
| 3 | “Quotes are versioned, approved, and sent; customer gets a link and can respond.” |
| 4 | “After booking, traveller pays/uploads in portal; ops sees one journey with gates.” |
| 5 | “On trip, changes and issues; after trip, feedback and rebook.” |
| 6 | “Leads see funnel and team performance in one place.” |
| 7 | “Staff see XP, missions, kudos—not commission on the same screen.” |
| 8 | “Commission and incentive statements tie to journeys and plans.” |
| 9 | “All admin knobs and edge integrations finished.” |

### How sections below map to phases

| Doc section | PRD phase(s) |
|-------------|----------------|
| §1 Program setup & design | 0 (all phases use designs) |
| §2 Phase 0 | 0 |
| §3 Phase 1 | 1 |
| §4 Phase 2 | 2 |
| §5 Phase 3 | 3 |
| §6 Journey hub & bookings | 4 |
| §7 Admin settings | 0–1 + 9 |
| §7b Phases 5–9 (MVP) | 5–9 |
| §8 Legacy sales & fulfillment | Pre-PRD; bridged in 1–9 |
| §12 Remaining (non-MVP) | Out of scope / polish tail |

---

## 1. Program setup & design

| Done | Detail |
|------|--------|
| ✅ | PRD-aligned planning docs: gap plan, screen matrix (`CRM_V1_SCREEN_MATRIX.csv`), design sources, manual testing, agent assignment |
| ✅ | **67** CRM v1 design screens in `design/crm-v1/*.dc.html` |
| ✅ | Shared staff UI: `crm-theme.css`, FM0 components (`CrmField`, `CrmInput`, `CrmSelect`, `CrmDrawer`) |
| ✅ | Role-based shell: `CrmAppShell`, sidebar/top bar, settings sub-nav, `aria-current` nav rules |

---

## 2. Phase 0 — Foundations (complete)

### Data model (Postgres + `initDb`)

| Done | Detail |
|------|--------|
| ✅ | `travellers`, `journeys`, `crm_tasks`, `crm_activities`, `crm_audit_entries`, `crm_teams` |
| ✅ | ID sequences: journey `J-YYYY-NNN`, quote `Q-YYYY-NNN` (`crmSequences.js`) |
| ✅ | `admin_users`: `crm_role`, `team_id`, `employment_type` |
| ✅ | Traveller SLA fields, pipeline-oriented columns |
| ✅ | Deal → traveller sync (`crmSyncFromDeals.js`), journey link on sync |
| ✅ | Traveller CRUD, E.164 dedupe, **merge** (`POST /crm/v1/travellers/:id/merge`) |
| ✅ | Audit on traveller and admin-user mutations (`crmAudit.js`) |
| ✅ | Backfill: `backend/scripts/migrate-crm-phase0-travellers.mjs` |

### Security & access

| Done | Detail |
|------|--------|
| ✅ | CRM capability middleware on `/crm/*` routes (`crmRouteAccess.js`) |
| ✅ | LQE restricted from deals/quotes where configured |

---

## 3. Phase 1 — Leads pipeline (complete)

### APIs (`/api/admin/crm/v1/...`)

| Done | Endpoint / area |
|------|-----------------|
| ✅ | My Day (`GET /my-day?scope=me\|team`) — queues, counts, LQE payload, bookings strip |
| ✅ | Travellers list/detail/create/patch, disposition, activities, journeys, tasks |
| ✅ | Tasks list/create/complete (completion can require disposition) |
| ✅ | Pipeline config `GET/PATCH /pipeline` |
| ✅ | Lead score weights `GET/PATCH /settings/lead-score`, rescore travellers |
| ✅ | Handoff suggest / assign / accept / reject |
| ✅ | Teams, dedupe-check, sync-travellers, me/agent profile |

### Automations tied to leads (Phase 1 behaviours)

| Done | Detail |
|------|--------|
| ✅ | Disposition on stage change (`crmTransitionGuard.js`) |
| ✅ | Traveller SLA worker (`crmTravellerSla.js`) — 30m/45m style warnings/breaches |
| ✅ | B3 five no-answer → Lost, B7 EOD no next step (cron) |

### Staff UI (migrated from design, MVP+)

| Screen | Route | What works |
|--------|-------|------------|
| 01 My Day | `/admin/crm/my-day` | Stat tiles, follow-up queues, tasks/bookings sidebar, disposition from queue |
| 03 Board | `/admin/crm/leads/board` | Stage columns, drag → disposition |
| 04 Leads list | `/admin/crm/leads` | Table/cards, filters (stub), bulk bar |
| 05 New lead | `/admin/crm/leads/new` | Create traveller → profile |
| 06 Disposition | drawer | Channel/outcome pills, CRM tokens |
| 07 Profile | `/admin/crm/leads/[id]` | Hero, contact actions, timeline, journeys |
| 08 Tasks | `/admin/crm/tasks` | Grouped list, detail panel |
| FM1 New task | drawer | `CrmNewTaskDrawer` |

### Qualification & handoff

| Done | Detail |
|------|--------|
| ✅ | LQE qualification panel, 6/6 checklist, scoring display |
| ✅ | Handoff to Travel Expert (B6 on automation tick) |
| ✅ | Deal ↔ traveller cross-links on `/admin/crm/requests` and leads |

### Quality

| Done | Detail |
|------|--------|
| ✅ | `npm run smoke:crm` in `backend` (auto-assign + regression + prod API smoke) |
| ✅ | `smoke-crm-v1-api.mjs` extended for reports, gamification, incentives, automations/runs, partners, journey hubs |
| ✅ | Traveller profile / board / tasks: resilient client fetches (no full-page fail on one API error) |

---

## 4. Phase 2 — Automation engine (complete)

### Platform

| Done | Detail |
|------|--------|
| ✅ | Tables: `crm_automations`, `crm_automation_runs`, pauses, message templates |
| ✅ | **77-ID catalogue** seeded (`crmAutomationCatalog77.js`) |
| ✅ | Unified runner, idempotent intake (`crmAutomationEngine.js`) |
| ✅ | Cron: `automation-tick` in `backend/vercel.json` (Pro + `CRM_CRON_SECRET`) |
| ✅ | P1 **live:** A1–A8, B1–B7, D7 balance MVP |
| ✅ | Intake on new deal / manual traveller |
| ✅ | B5 ON_HOLD wake-up bridge |
| ✅ | WhatsApp hook via `CRM_WHATSAPP_API_URL` + approved template flag |
| ✅ | **C1–C10** quote automations live (`crmAutomationQuotes.js`) |
| ✅ | **D1–D10** payment automations live (`crmAutomationPayments.js`) |
| ✅ | **E1–E10** document/journey automations (`crmAutomationJourney.js`) |
| ✅ | **F1–F8** travel-day automations (`crmAutomationTravel.js`) |
| ✅ | **G/H/I** ops automations (`crmAutomationOps.js`) · I1/I8 reports & integration health |
| ✅ | AU2 **step builder** (`CrmAutomationStepBuilder`) · P2 hub `/settings/automations/p2` |
| ✅ | Dedicated run log page `/settings/automations/runs` |

### Admin UI (AU1–AU4, AU10)

| Screen | Route |
|--------|-------|
| AU1 Automations list | `/admin/crm/settings/automations` |
| AU2 Builder (JSON MVP) | `/admin/crm/settings/automations/[code]` |
| AU3 Run log | automations UI + API `GET /crm/v1/automation-runs` (failures → task) |
| AU4 Templates | `/admin/crm/settings/templates` |
| AU5 Pause on record | `CrmAutomationPausePanel` on traveller profile |
| AU10 Integrations | status API + panel on AU1 |

---

## 5. Phase 3 — Quotes & approvals (complete)

### Backend — CRM-native quotes (`crm_quote_*`); `deal_proposals` legacy mirror only

| Done | Detail |
|------|--------|
| ✅ | Columns: `quote_number`, `cost_paise`, `discount_percent`, `margin_percent`, `approval_status`, `approval_note`, `frozen_at` |
| ✅ | `Q-YYYY-NNN` assigned on new proposal |
| ✅ | `PATCH /crm/deals/:dealId/proposals/:proposalId/commercial` — margin/discount → auto `pending` if discount >10% or margin <8% |
| ✅ | `GET /crm/v1/quote-approvals` — pending queue |
| ✅ | `POST /crm/v1/quote-approvals/:proposalId/resolve` — approve/reject (team lead capability) |
| ✅ | Send blocked when approval pending/rejected; **freeze on send** |

### Backend — `crm_quotes` bridge + Q3 public API

| Done | Detail |
|------|--------|
| ✅ | Tables `crm_quotes`, `crm_quote_versions`, `crm_quote_options`, `crm_quote_line_items`; writes in `crmQuoteWrites.js` |
| ✅ | `crmQuoteLineItems.js` — priced itinerary rows → per-line margin; Q6 rollup with option sell/cost |
| ✅ | `crmQuoteLegacyMirror.js` — upsert `deal_proposals` after CRM mutations (payments FK) |
| ✅ | Options A/B/C from itinerary variants (max 3); **per-option sell** from each booking `estimatedTotal` |
| ✅ | `GET /crm/v1/deals/:dealId/quote` · `PATCH …/quote/options` (draft option sell override) |
| ✅ | Public `GET/POST /api/quotes/public/:token` — view tracking, change request → `REVISION_REQUESTED`, accept with **selected A/B/C** |
| ✅ | Accept selects primary itinerary + aligns proposal `amount_paise` / `booking_id` |
| ✅ | `POST /crm/deals/:id/proposals/revise` — clone sent quote (+ feedback) into new draft; deal `REVISION_REQUESTED` → `QUOTE_IN_PROGRESS` |

### Quote automations (C-series, partial)

| Code | Status | Behaviour |
|------|--------|-----------|
| **C1** | ✅ Live (cron tick) | Deal in `DISCOVERY_PENDING` / `QUOTE_IN_PROGRESS` with no `SENT`/`ACCEPTED` proposal for **24h** → assignee task (`CRM_C1_QUOTE_DUE_HOURS`) |
| **C4** | ✅ Live (event) | Commercial edit triggers Q6 `pending` → team lead **review task** (+ existing approvals queue) |
| **C7** | ✅ Live (event) | Q3 page opened **3+ times** → high-priority call task for owner |
| **C2** | ✅ Live (cron) | 36h no sent quote → Team Lead task |
| **C3** | ✅ Live (cron) | SENT 72h+, zero views → owner follow-up |
| **C5** | ✅ Live (cron) | Expires within 48h → owner chase task |
| **C6** | ✅ Live (cron) | SENT 48h+ not viewed → `C6_QUOTE_NUDGE` template / activity |
| **C8** | ✅ Live (cron) | Past `expires_at` while SENT → renew task |
| **C9** | ✅ Live (event) | On accept → payment collection task |
| **C10** | ✅ Live (event) | Q3 change request → 12h revise task |

Implementations: `backend/src/crm/crmAutomationQuotes.js` · wired in `crmAutomationEngine.js` · C1/C2/C3/C5/C6/C8 on `automation-tick`

### Staff UI — quote workspace

| Screen | Route |
|--------|-------|
| Quotes list | `/admin/crm/quotes` |
| 09 Builder | `/admin/crm/quotes/[dealId]/build` — itinerary + **A/B/C panel** (draft sell edit) + Q6 |
| Q2 Send | `/admin/crm/quotes/[dealId]/send` — preview, channels, send/freeze |
| **Q4 Revise** | `/admin/crm/quotes/[dealId]/revise` — traveller change request, 12h SLA banner, start draft vN+1 |
| Q5 Compare | `/admin/crm/quotes/[dealId]/compare` — version table |
| Q6 Approvals | `/admin/crm/approvals` — handoffs, revisions, tokens, **margin queue** |
| **Q3** | `/q/[token]` — traveller compare options, pick one, accept / change request |

Shared: `CrmQuoteWorkspaceNav`, `CrmQuoteOptionsPanel`, `CrmQuoteApprovalCheck`, `lib/crm/quoteApproval.ts`, `PublicTravellerQuoteView`

### Phase 3 follow-ups (non-blocking)

- Polish vs `Quote-Revise.dc.html`; quiet-hours hold for C6 (AU8)

---

## 6. Journey hub & bookings (Phase 4 UI slice)

### Traveller trip portal (L5 / L5b — MVP)

| Item | Route / API |
|------|-------------|
| Portal home | `/trips/portal/[dealId]` — Overview, Payments, Documents, **Itinerary**, **Travel kit** |
| Auth API | `GET /api/auth/portal/deals/:dealId` · `POST …/documents/:type` (multipart) |
| Storage | `journey_portal_uploads` + S3 or `data/portal-uploads/` fallback |
| Account link | `portalHref` on `/api/auth/trips` when deal is post-quote |
| Staff review | `GET/PATCH /crm/v1/deals/:dealId/portal-uploads` · L3 documents tab panel |
| CRM activity | Upload logs `L5:` inbound activity on traveller timeline |
| **P2 OCR** | `portalDocumentOcr.js` — optional hook or OpenRouter vision · `ocr_*` columns · L3 **OCR hint** for staff |
| On-trip check-in | L5 daily mood card · L6 departures chips · **F3** chase after 10:00 IST |

---

### Hub screens

| Screen | Route / tab | What works |
|--------|-------------|------------|
| L1 Journey hub | `/admin/crm/journeys/[id]` | Progress bar, RTT checklist, money sidebar, section tabs |
| L2 Payments | hub tab | KPIs, schedule (deal payments + ops instalments), attempts, record-payment aside |
| L3 Documents | hub tab | Checklist from trip-ops stage, review aside, request missing → ops/deal |
| Quote | hub tab | Links to quote workspace + version summary |
| L4 Partners & vouchers | hub tab | Confirmations table, travel kit gate from checklist |
| 10 Bookings | `/admin/crm/bookings` | Status list, journey hub links |
| Overview | hub tab | Next actions, portal/deal cross-links |

Libs/components: `journeyChecklist.ts`, `journeyPayments.ts`, `journeyDocuments.ts`, `CrmJourneyPaymentsTab`, `CrmJourneyDocumentsTab`, `CrmJourneyQuoteTab`, `CrmJourneyPartnersTab`

**API:** `GET /crm/v1/journeys/:id`, `GET /crm/v1/journeys/by-deal/:dealId`, create journey

### Phase 4 backend (gates, lifecycle, payments, automations)

| Done | Detail |
|------|--------|
| ✅ | `crmJourneyGates.js` — RTT checklist API · C4 transition guard |
| ✅ | `crmJourneyState.js` — lifecycle sync from deal/trip op · `PATCH /crm/v1/journeys/:id` |
| ✅ | `crmPaymentSchedule.js` — AU9 T-45/30/14 `ops_installments` · recalc on departure change |
| ✅ | `crmAutomationPayments.js` — **D2** on paid · **D4** bank transfer verify |
| ✅ | `crmAutomationJourney.js` — **E3** doc chase · **E6** gate audit |
| ✅ | `crmAutomationTravel.js` — **F1** T-7 briefing |
| ✅ | `crmJourneyHubFeed.js` — Activity + Changes feeds |
| ✅ | `crmPortalHygiene.js` — masked storage keys · 90-day upload prune (cron tick) |
| ✅ | Hub **Activity** + **Changes** tabs (real feeds) |

### Phase 4 polish (completed)

| Done | Detail |
|------|--------|
| ✅ | `crmPaymentReceipts.js` + `nextReceiptNumber` — India FY **`RC-####`** · **D3** receipt log/template |
| ✅ | Bank transfer — `awaiting_verification` · `POST …/verify-bank-transfer` · journey payments UI |
| ✅ | `crmJourneyPartners.js` — **`journey_partner_lines`** · L4 confirm / voucher ready |
| ✅ | `crmDocumentRules.js` — FM6 defaults + per-destination · masked PAN filenames on staff list |
| ✅ | **D5** overdue instalments · **E1** portal upload task · **F2** departure-day checklist |

---

## 7. Admin settings (A1–A5 + assignment)

| Screen | Route | What works |
|--------|-------|------------|
| A1 Users | `/admin/crm/settings/users` | CRM users panel; invite → `/admin/users` |
| A2 Scoring | `/admin/crm/settings/scoring` | Parameter table chrome, stage cards, thresholds, save/rescore |
| A3 Assignment | `/admin/crm/settings/assignment` | Auto-assign rules UI; pools → legacy editor |
| A4 SLA | `/admin/crm/settings/sla` | Targets table + escalation flags in `site_config` (`crmSlaConfig.js`) |
| A5 Pipeline | `/admin/crm/settings/pipeline` | Stage/status editor |

| AU6 Availability / leave | `/admin/crm/settings/availability` | Leave roster · OOO pauses gamification streaks |
| AU8 Hours & holidays | `/admin/crm/settings/hours` | Business hours · CSV holiday merge → intake automations |
| AU9 Policies | `/admin/crm/settings/policies` | Cancellation tiers · payment/document rules |
| AU10 Integrations | `/admin/crm/settings/integrations` | WhatsApp, Slack, **flight status**, **portal OCR** channels |
| G4 Gamification | `/admin/crm/settings/gamification` | XP rules · rewards fulfilment queue |
| G6/G7 Incentives | `/admin/crm/settings/incentives` | Plans · four-eyes propose/approve live · acceptance panel |

**Note:** SLA **config is stored**; most timers run via traveller/deal SLA workers + automation A5/A6.

---

## 7b. Phases 5–9 — dashboards, growth, incentives (MVP live)

### Dashboards & reports (R1–R4, phase 6)

| Screen | Route | What works |
|--------|-------|------------|
| R1 Admin | `/admin/crm/dashboard` (admin role) | Manager KPIs · lead routing funnel · capacity bars · assignment rules table · pass **3** design copy |
| R2 Team Lead | same route (team_lead) | Decision queue (bank verify, NPS recovery, rewards, approvals) · TL KPI strip |
| R3 LQE | same route (lqe) | `CrmLqeDashboard` · qualification queues from My Day |
| R4 Travel Expert | same route (TE) | **My sales dashboard** KPIs · gamification strip · quotes/bookings sections |
| Reports hub | `/admin/crm/reports` | Funnel bars · team table · links to settings |

**API:** `GET /crm/v1/reports/dashboard` · `crmAssignAudit.js` (assign latency, rule stats)

### Post-trip & on-trip (phase 5)

| Item | Route / detail |
|------|----------------|
| L6 Departures | `/admin/crm/departures` — live check-in chips · KPI x/y checked in |
| L7 Post-trip | `/admin/crm/journeys/[id]/post-trip` — NPS · ratings · share consent |
| L8 Changes | hub tab + `/journeys/[id]/changes` — formal change requests |
| FM4 Trip issue | `CrmLogTripIssueDrawer` · `crm_journey_trip_issues` · **H4** SLA on tick |
| Co-travellers | L3 documents tab |
| Bulk leads | `CrmLeadsBulkDrawer` · `POST /crm/v1/travellers/bulk` |

### Gamification (phase 7)

| Item | Detail |
|------|--------|
| XP ledger | Disposition, tasks, handoff hooks (`crmGamification.js`) |
| G1 Performance | `/admin/crm/me/performance` |
| G4 Admin rules | `/admin/crm/settings/gamification` |
| G5 Rewards | R2 decision strip · `GET/PATCH /crm/v1/rewards/redemptions` |
| Leaderboard strip | On R4 dashboard (no money on leaderboard) |

### Incentives (phase 8)

| Item | Detail |
|------|--------|
| G6/G7 plans | Plans admin · per-plan logic editor |
| Accrual | `accrueIncentiveForWonDeal` on `CLOSED_WON` |
| Payroll export | `GET …/incentives/payroll-export` |
| §18 acceptance | `crmIncentiveAcceptanceFixtures.js` in `npm run smoke:crm` |

### P2 integrations (phase 9 tail)

| Item | Detail |
|------|--------|
| Portal OCR | See §6 L5 — `CRM_PORTAL_OCR_URL` or OpenRouter |
| Flight webhook | `POST /api/internal/crm/flight-status-webhook` — E9 schedule tasks |
| FM3 roster | `crm_travel_partner_roster` · partners add drawer · bookings **partners** column |

### Screen matrix

| Done | Detail |
|------|--------|
| ✅ | `docs/CRM_V1_SCREEN_MATRIX.csv` — **67** rows synced (`migrated_pass*` / `design_only`) |
| ✅ | Regenerate: `node backend/scripts/sync-crm-screen-matrix.mjs` |

**Design-only (not built as pages):** Q0 quote flow map, L0 lifecycle map, G3 gamify options catalogue, FM7 portal traveller-details phone.

---

## 8. Legacy sales & fulfillment (production paths)

These predate CRM v1 but are **integrated** with the new shell and bridges.

| Area | Route / module | Status |
|------|----------------|--------|
| Deal pipeline | `/admin/crm/requests`, `/admin/crm/requests/[id]` | Primary for itinerary, proposals, Razorpay links, transitions |
| Auto-assign | `crmAutoAssign.js`, pools, capacity | [CRM_AGENT_ASSIGNMENT.md](./CRM_AGENT_ASSIGNMENT.md) |
| Deal SLA cron | `dealSla.js`, internal cron routes | Done (Vercel Pro) |
| Trip operations C1–C7 | `/admin/crm/operations` | MVP pipeline, handover, documents stage, ops tasks |
| Ops installments | `opsInstallments.js` | Schedule + mark paid; surfaced in journey payments tab |
| Customers / attribution | `/admin/crm/customers` | Search + deal list |
| At-risk deals | `/admin/crm/at-risk` | SLA / follow-up risk list |
| Departures | `/admin/crm/departures` | Board + portal check-in integration |
| Partners directory | `/admin/crm/partners` | FM3 roster drawer · DMC/flights ledger |
| Role dashboards | `/admin/crm/dashboard`, `/reports` | **R1–R4 MVP** (see §7b) |
| Approvals | `/admin/crm/approvals` | Handoff, revision, token, **Q6 margin** |

---

## 9. Staff routes inventory (`/admin/crm/...`)

| Path | Purpose |
|------|---------|
| `/` | Redirect / entry |
| `/my-day` | My Day |
| `/dashboard` | Role dashboard (lite) |
| `/leads`, `/leads/board`, `/leads/new`, `/leads/[travellerId]` | Leads |
| `/tasks` | Tasks workspace |
| `/quotes`, `/quotes/[dealId]/build\|send\|compare\|revise` | Quotes |
| `/approvals` | Approvals queue |
| `/bookings` | Bookings list |
| `/journeys/[id]`, `/journeys/[id]/changes`, `/journeys/[id]/post-trip` | Journey hub |
| `/requests`, `/requests/[id]` | Deal pipeline |
| `/operations`, `/operations/[id]` | Trip ops |
| `/ops-tasks` | Ops task list |
| `/partners` | Partners |
| `/departures` | Departures |
| `/at-risk` | At-risk deals |
| `/customers` | Customer search |
| `/reports` | Reports hub (funnel + team) |
| `/me/availability`, `/me/performance` | Agent self-service |
| `/settings/users`, `/scoring`, `/assignment`, `/pipeline`, `/sla` | Admin settings |
| `/settings/availability`, `/hours`, `/policies`, `/integrations` | AU6–AU10 |
| `/settings/gamification`, `/settings/incentives`, `/incentives/[planId]` | G4/G6/G7 |
| `/settings/automations`, `/settings/automations/[code]`, `/runs`, `/p2` | Automations |
| `/settings/templates` | Message templates |

---

## 10. Key backend modules (reference)

| Module | Role |
|--------|------|
| `backend/src/crm/travellers.js` | Traveller domain |
| `backend/src/crm/journeys.js` | Journey domain |
| `backend/src/crm/crmMyDay.js` | My Day aggregation |
| `backend/src/crm/crmDispositions.js` | Dispositions |
| `backend/src/crm/crmTasks.js` | CRM tasks |
| `backend/src/crm/crmHandoffs.js` | LQE → TE handoff |
| `backend/src/crm/crmPipelineConfig.js` | Pipeline stages |
| `backend/src/crm/crmLeadScoreConfig.js` | Scoring weights |
| `backend/src/crm/crmSlaConfig.js` | SLA targets (admin UI) |
| `backend/src/crm/crmAutomation*.js` | Automation engine |
| `backend/src/dealProposals.js` | Proposals + Q6 commercial |
| `backend/src/deals.js`, `dealStateMachine.js` | Legacy deal CRM |
| `backend/src/tripOperations.js` | Ops C1–C7 |

---

## 11. Deployment & environments

| Environment | Frontend | API |
|-------------|----------|-----|
| Production | https://www.ternigo.in · `/admin/crm` | https://ternigo-api-one.vercel.app |
| Staging | https://ternigo-web-staging.vercel.app | https://ternigo-api-staging.vercel.app |

**Commands**

- `npm run deploy` — queue prod API + web (Vercel CLI, scope `ternigo`)
- `npm run deploy:staging` — staging projects
- `npm run deploy:prod` — full script incl. admin env (`scripts/deploy-production.sh`)

**Last production deploy (2026-12-14, closing pass — OCR + E9 + dashboard pass 3):**

| Target | Deployment ID | Ship notes |
|--------|----------------|------------|
| **ternigo-api** | `dpl_6PppGH1tbevPDYACc6sxXXfPea3p` | Portal OCR · flight webhook · integrations status · reports/teSales KPIs |
| **ternigo-web** | `dpl_FiGgoPAGGouj6M3NJ8qExUjo4vMC` | R1/R2/R4 pass 3 · L3 OCR hints · AU10 flight/OCR channels |

Aliases: https://ternigo-api-one.vercel.app · https://www.ternigo.in (`/admin/crm`, `/trips/portal/…`).

**Health:** `GET https://terningo-api-one.vercel.app/health` → `database: connected`

**Infra needs:** Neon `DATABASE_URL`, `CRM_CRON_SECRET`, optional `CRM_WHATSAPP_API_URL`, `CRM_PORTAL_OCR_URL` / OpenRouter for OCR, Vercel Pro for crons

---

## 12. Remaining vs full PRD (~22–26% — roadmap tail)

These items are **explicitly not** claimed as done; use for prioritisation with stakeholders.

| Area | What's left |
|------|-------------|
| **Design-only screens** | Q0 (quote flow map), L0 (lifecycle map), G3 (gamify catalogue), FM7 (portal traveller-details phone) |
| **UI fidelity** | Filter pills still stub on some lists; not every one of **67** designs at pixel pass 3 |
| **Single product path** | Retire co-primary **`/admin/crm/requests`** for journey-first quotes/itinerary (migration decision) |
| **Integrations** | Production WhatsApp keys; optional `CRM_FLIGHT_STATUS_API_URL` poll; bank feed |
| **PRD depth** | Full missions/streaks UX (G3), TE monthly targets on R4, amendment/cancel at full Q10 depth, partner payout settlement |
| **AU2** | Visual automation graph beyond step builder + JSON |

**Quality gate in CI:** `cd backend && npm run smoke:crm` (auto-assign, regression, §18 incentives, optional prod API smoke when network allows).

---

## 13. How this doc stays current

Update this file when landing a **user-visible milestone** (new screen, API surface, or phase exit). Day-to-day checkbox updates can stay in [CRM_V1_IMPLEMENTATION_STATUS.md](./CRM_V1_IMPLEMENTATION_STATUS.md).
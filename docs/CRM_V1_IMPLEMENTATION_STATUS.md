# Ternigo CRM v1 — implementation status

**Last updated:** 2026-12-14  
**PRD:** Ternigo CRM — Product Requirements & Developer Handover (4 Dec 2026)  
**Design source:** [`design/crm-v1/`](../design/crm-v1/) (67 screens) — [screen matrix](./CRM_V1_SCREEN_MATRIX.csv)  
**Planning:** [Gap & implementation plan](./CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md) · [Legacy CRM MVP](./CRM_HANDOFF.md)  
**Full inventory of work done (stakeholder-ready):** [CRM_V1_WORK_COMPLETED.md](./CRM_V1_WORK_COMPLETED.md) · **Non-technical:** [CRM_V1_PRODUCT_HANDOVER.md](./CRM_V1_PRODUCT_HANDOVER.md)

This document is the **live checklist** for what is built in the repo vs PRD v1. It is updated as phases land.

---

## Deployment note

| Environment | Frontend | API | How to deploy |
|-------------|----------|-----|----------------|
| **Production** | https://ternigo-web.vercel.app · https://www.ternigo.in | https://ternigo-api-one.vercel.app | `bash scripts/deploy-production.sh` (Vercel CLI, scope `ternigo`) |
| **Staging** | https://ternigo-web-staging.vercel.app | https://ternigo-api-staging.vercel.app | `bash scripts/deploy-staging.sh` after `scripts/setup-staging-vercel-env.sh` |

### Last deploy run (2026-12-14, production — FM3 roster + R1 KPI pass 3)

| Target | Result | Notes |
|--------|--------|--------|
| **ternigo-api** (prod) | **Ready** | Inspect: `dpl_3DVRCoZDHAXLJije8dA7Xeho2xZB` · https://terningo-api-one.vercel.app — `crm_travel_partner_roster` · manager KPIs |
| **ternigo-web** (prod) | **Ready** | Inspect: `dpl_BXGgaqkHoy3MQgiaKb62B8Ao9DCp` · https://www.ternigo.in — FM3 drawer · bookings partners col |

### Prior deploy run (2026-12-14, production — assign latency + R2 decisions)

| Target | Result | Notes |
|--------|--------|--------|
| **ternigo-api** (prod) | **Ready** | Inspect: `dpl_93KgD8Vub8XyTRC5BY7CvRfPk5hE` · https://ternigo-api-one.vercel.app — `assign_latency_ms` · bank/NPS decision queue · B6 audit |
| **ternigo-web** (prod) | **Ready** | Inspect: `dpl_7K2djCHKmQUHDtgz8VWMXxjBg5B2` · https://www.ternigo.in — R2 KPI strip + verify/recovery chips · R4 TE KPIs |

### Prior deploy run (2026-12-14, production — assign audit + rewards store + R2/R4)

| Target | Result | Notes |
|--------|--------|--------|
| **ternigo-api** (prod) | **Ready** | Inspect: `dpl_R5DtzyAdQWXjRCXa8J5KwSxAENPk` · https://ternigo-api-one.vercel.app — `crm_assign_events` · redeem API · `teamLeadOps` |
| **ternigo-web** (prod) | **Ready** | Inspect: `dpl_Dmp9kDRMkwHsAJ8uSTDznaa7nSMj` · https://www.ternigo.in — R1 rules table · G5 rewards · R2/R4 dashboards (build fix: `CrmGamificationStrip`) |

### Prior deploy run (2026-12-14, production — F4–F8 / G–I automations + R1 admin dashboard)

| Target | Result | Notes |
|--------|--------|--------|
| **ternigo-api** (prod) | **Ready** | Inspect: `dpl_14TNRVxEumh31wead3H7pFj18454` · https://ternigo-api-one.vercel.app — **F4–F8**, **G4–G8**, **H3/H5–H8**, **I6–I8** live handlers · reports `adminOps` |
| **ternigo-web** (prod) | **Ready** | Inspect: `dpl_FeSMEdM7a4CHiE1WYTqMrhjytDJj` · https://www.ternigo.in — **R1** `CrmAdminDashboard` capacity + routing KPIs |

### Prior deploy run (2026-12-14, production — daily check-in + F3)

| Target | Result | Notes |
|--------|--------|--------|
| **ternigo-api** (prod) | **Ready** | Inspect: `dpl_9h1KTKsoiqfpPbesHKdM51Uc5FH8` · https://ternigo-api-one.vercel.app — `journey_daily_check_ins`, portal check-in POST, **F3** automation |
| **ternigo-web** (prod) | **Ready** | Inspect: `dpl_FhdqUUrsEYMzTR95aDfSZzZwgzyq` · https://www.ternigo.in — L5 daily check-in card, L6 board chips |

**Health:** `GET https://ternigo-api-one.vercel.app/health` → `database: connected`.

### Prior deploy run (2026-12-14, production — CRM reports/gamify + regression)

| Target | Result | Notes |
|--------|--------|--------|
| **ternigo-api** (prod) | **Ready** | Inspect: `dpl_4rzpfEAAYsn7DAHPZ7j5k6kNRNai` · alias https://terningo-api-one.vercel.app — reports, gamification, incentives, G/H/I automation ops, post-trip APIs |
| **ternigo-web** (prod) | **Ready** | Inspect: `dpl_CyM5yMWFvqjmWWXoE1z8VcMkTZ8n` · profile/board/tasks resilient fetches |

**Regression:** `cd backend && npm run smoke:crm` → pass (extended API smoke phases 6–8). Manual profile + board on prod — **pass** (user-confirmed).

### Prior deploy run (2026-12-14, production — `npm run deploy`)

| Target | Result | Notes |
|--------|--------|--------|
| **ternigo-api** (prod) | **Queued** | Inspect: `dpl_EhQpPoBskZHKooctrWCoR15B9Ghn` · https://ternigo-api-one.vercel.app — Phase 3 quote CRM writes + line items; Phase 4 gates **E3/E6**, journey feeds |
| **ternigo-web** (prod) | **Queued** | Inspect: `dpl_mHw4GNkVvvbeLWEeYxzHSBXCZa49` · https://www.ternigo.in — journey **Activity/Changes** tabs, gate chip on hub |

### Prior deploy run (2026-12-14, production — earlier same day)

| Target | Result | Notes |
|--------|--------|--------|
| **ternigo-api** (prod) | **Queued** | Inspect: `dpl_C7t1AxaiQLTgGvj9N9b3zdF99Epv` · alias https://ternigo-api-one.vercel.app — **C2–C10** quote automations, **L5** portal + `journey_portal_uploads` (`initDb`) |
| **ternigo-web** (prod) | **Queued** | Inspect: `dpl_BCw6C5ya5j4RdPADc3kpHHujVKA6` · https://www.ternigo.in — `/trips/portal/[dealId]`, account **Trip portal** links, CRM portal upload review |

Pre-alias health (current prod): `GET https://ternigo-api-one.vercel.app/health` → `database: connected` · https://www.ternigo.in → 200 (until new deployment is **Ready**, aliases may still serve the prior build).

### Prior deploy run (2026-12-14, production — earlier same day)

| Target | Result | Notes |
|--------|--------|--------|
| **ternigo-api** (prod) | **Deployed** | `dpl_6eVy3gwdndx5cACvRTSpkTEusGje` |
| **ternigo-web** (prod) | **Deployed** | `dpl_FAGM4fpMfXgqUWUUnkJcSAh5uYJF` |

### Prior deploy run (2026-12-11, production — `npm run deploy`)

| Target | Result | Notes |
|--------|--------|--------|
| **ternigo-api** (prod) | **Queued** | Inspect: `dpl_4yJ96rajmJ4rLuwQTtzAwxhu6jSQ` |
| **ternigo-web** (prod) | **Queued** | Inspect: `dpl_BrmXx9enhkFyhgTK9h9L7YWxZyEq` |

### Prior deploy run (2026-12-11, production — earlier)

| Target | Result | Notes |
|--------|--------|--------|
| **ternigo-api** (prod) | **Deployed** | Journey hub L2/L3, quote Q2/Q5/Q6, admin A2/A4/A5 |
| **ternigo-web** (prod) | **Deployed** | Same session features on `/admin/crm` |

### Prior deploy run (2026-12-11, staging)

| Target | Result | Notes |
|--------|--------|--------|
| **ternigo-api-staging** | **Deployed** | https://ternigo-api-staging.vercel.app |
| **ternigo-web-staging** | **Deployed** | https://ternigo-web-staging.vercel.app — quote builder, journey hub tabs, A1/A3 settings UI |

### Prior deploy run (2026-03-26, production + pass 2)

| Target | Result | Notes |
|--------|--------|--------|
| **ternigo-api** (prod) | **Deployed** | CRM me/agent, traveller tasks, task scope |
| **ternigo-web** (prod) | **Deployed** | Full CRM nav screens, FM1 new task drawer |

### Prior deploy run (2026-03-26)

| Target | Result | Notes |
|--------|--------|--------|
| **ternigo-api-staging** | **Deployed** | https://ternigo-api-staging.vercel.app — includes CRM v1 API |
| **ternigo-web-staging** | **Deployed** | https://ternigo-web-staging.vercel.app — after fixing `crmNavConfig.ts` build |
| **ternigo-api** (prod) | **Deployed** | https://ternigo-api-one.vercel.app — health `database: connected` |
| **ternigo-web** (prod) | **Deployed** | https://www.ternigo.in / https://ternigo-web.vercel.app — CRM at `/admin/crm` |

Staging may use **Vercel Deployment Protection** — use team login or `vercel curl` to verify. Confirm staging `DATABASE_URL` points at Neon **staging** branch before exercising CRM migrations.

**Requirements:** `npx vercel login`, Neon `DATABASE_URL` on the API project, `CRM_CRON_SECRET` (or `CRON_SECRET`) for internal cron routes. CRM v1 tables are created on API startup via `initDb()` when Postgres is connected.

**Post-deploy (CRM):**

1. Hit API health: `GET /health` → `database: connected`.
2. Sign in to `/admin` → **CRM → My Day** (syncs travellers on first load).
3. Optional backfill: `DATABASE_URL=… node backend/scripts/migrate-crm-phase0-travellers.mjs`.
4. **Vercel Pro:** SLA + automation crons are in `backend/vercel.json` (requires Pro + `CRM_CRON_SECRET`; see [CRM_HANDOFF.md](./CRM_HANDOFF.md)).
5. **Automations:** Optional `CRM_WHATSAPP_API_URL` for outbound WhatsApp when templates are marked approved.

---

## Overall progress (rough)

| Layer | ~Done | Notes |
|-------|-------|--------|
| PRD full v1 | **~74–78%** | Screen matrix pass 3 · OCR · E9 flight webhook · R1/R4 dash copy |
| Phase 0 foundations | **100%** | FM0 field kit, optimistic locking, crons in `vercel.json` |
| Phase 1 leads | **100%** | LQE queue (R3), pipeline bridge links, full P1 scope |
| **Phase 2 automations** | **100%** | Engine, 77-ID AU1 catalogue, P1 live + stubs; AU2–AU4, AU10 MVP |
| Phase 3 quotes | **100%** | CRM-native writes · line-item margin · legacy mirror for payments |
| Phase 4 journey + portal | **~100%** | FY receipts · bank verify · FM3/FM6 · D3/D5/E1/F2 · L5 mobile pass |
| Phase 6 reports | **MVP** | R1–R4 API + dashboards · funnel · SLA tiles |
| Phase 7 gamify | **MVP** | XP ledger · G1/G2 performance · G4 admin · leaderboard |
| Phase 8 incentives | **MVP** | G6/G7 plans · accrual table · earnings on performance |
| Phase 5 post-trip | **~98%** | L6 board reads portal check-ins · F3 chase · FM4 |
| Phase 9 admin | **MVP+** | AU6 roster · AU8 holiday CSV · AU9 tier editor · AU10 |
| Remaining | **⬜** | Pixel polish on design-only screens (Q0, L0, G3, FM7) · live flight API poll partner |

---

## Phase 0 — Foundations

| Item | Status | Where |
|------|--------|--------|
| Postgres schema (`travellers`, `journeys`, `crm_tasks`, `crm_activities`, `crm_audit_entries`, `crm_teams`, sequences) | **Done** | `backend/src/db.js` |
| `admin_users.crm_role`, `team_id`, `employment_type` | **Done** | `initDb` + seed team |
| Deal → traveller sync | **Done** | `crm/crmSyncFromDeals.js`, `travellers.upsertTravellerFromDeal` |
| Journey `J-YYYY-NNN` + link on sync | **Done** | `crm/journeys.js`, `crmSequences.js` |
| Traveller create / patch / dedupe (E.164 phone) | **Done** | `travellers.js`, APIs |
| Admin invite/edit CRM role + team | **Done** | `adminUsers.js`, `/admin/users` UI |
| Audit on traveller + admin user mutations | **Done** | `crmAudit.js` |
| CRM capability matrix (subset) | **Done** | `crmRouteAccess.js` middleware on `/crm/*` |
| Backfill script | **Done** | `backend/scripts/migrate-crm-phase0-travellers.mjs` |
| Role-based CRM shell + nav (`aria-current`) | **Done** | `CrmAppShell`, `crmNavConfig.ts` |
| 67 design screens in repo | **Done** | `design/crm-v1/` |
| FM0 form kit (full) | **Done** | `CrmField` (blur validation), `CrmInput`, `CrmSelect`, `CrmDrawer`, validators |
| Design tokens from `tokens.json` | **Done** | `crm-theme.css` (+ `--crm-accent`) |
| `Q-YYYY-NNN` quote sequences | **Done** | `crmSequences.nextQuoteNumber` |
| Full `requireCrmCapability` on every route | **Done** | `crmRouteAccessMiddleware` |
| Traveller dedupe merge (not just warn) | **Done** | `POST .../merge`, manual lead merge-into |

**Phase 0 exit (PRD):** invite user with role → create traveller with dedupe → journey linked → audit on update — **met in staging** when `DATABASE_URL` is set.

---

## Phase 2 — Automation engine (**complete**)

| Item | Status | Where |
|------|--------|--------|
| `crm_automations` + `crm_automation_runs` + pauses + templates | **Done** | `backend/src/db.js` |
| **77-ID catalogue** seeded (A1–A8 … I1–I8) | **Done** | `crm/crmAutomationCatalog77.js` |
| Unified runner + idempotent intake keys | **Done** | `crm/crmAutomationEngine.js` |
| P1 live: A1–A8, B1–B7 (+ D7 balance MVP) | **Done** | handlers + cron `automation-tick` |
| Intake on new deal / manual traveller | **Done** | `deals.ensureDealBySource`, `createTraveller` |
| B5 ON_HOLD wake-up bridge | **Done** | `runB5OnHoldWakeUp` |
| AU1 list / enable / test mode | **Done** | `/admin/crm/settings/automations` |
| AU2 config builder (JSON) | **Done** | `/admin/crm/settings/automations/[code]` (D7) |
| AU3 run log + failure → task | **Done** | run log UI + `createCrmTask` on failed run |
| AU4 message templates | **Done** | `/admin/crm/settings/templates` |
| AU5 pause on traveller profile | **Done** | `CrmAutomationPausePanel` |
| AU10 integrations status | **Done** | `GET /crm/v1/integrations/status` + AU1 panel |
| WhatsApp send hook | **Done** | `CRM_WHATSAPP_API_URL` + approved template flag |
| C–I series (quotes, journey, trip…) | **Live (MVP)** | D/E depth slice + scheduled tick runs all live `every_tick` rules |

**Phase 2 exit (PRD):** auto-reply on intake with run log; duplicate webhook idempotency on ingest prefix; cron runs visible in AU3 — **met**.

---

## Phase 1 — Leads pipeline (complete)

| Item | Status | Where |
|------|--------|--------|
| My Day API + UI (queues, counts, bookings strip, me/team) | **Done** | `crmMyDay.js`, `/admin/crm/my-day` |
| Disposition API + drawer on deal / profile | **Done** | `crmDispositions.js`, `CrmDispositionDrawer` |
| Transition guard (disposition on stage change) | **Done** | `crmTransitionGuard.js` — prod default on |
| B7 EOD no next step | **Done** | `crmAutomations.js` + cron hook |
| B3 five no-answer → Lost | **Done** | same |
| Traveller list + profile (07-lite) | **Done** | `/admin/crm/leads`, `/admin/crm/leads/[id]` |
| Kanban board (03) + drag disposition | **Done** | `/admin/crm/leads/board` + `CrmLeadsBoard` |
| Leads list to design 04 | **Done (MVP)** | table + cards at `/admin/crm/leads` |
| New lead drawer (05) | **Done (MVP)** | `/admin/crm/leads/new` → traveller profile |
| Tasks complete → disposition | **Done** | `POST /crm/v1/tasks/:id/complete` |
| FM1 new task dialog | **Done** | `POST /crm/v1/tasks` + `CrmNewTaskDrawer` |
| LQE 6/6 + handoff B6 | **Done** | qualification panel, handoff APIs, B6 on automation tick |
| Scoring admin weights A2 | **Done** | `/admin/crm/settings/scoring`, `site_config` weights |
| Configurable pipeline stages | **Done** | `GET/PATCH /crm/v1/pipeline` + disposition sync |
| SLA on traveller (30m/45m) | **Done** | `crmTravellerSla.js` via A5/A6 automations |
| LQE dashboard / qualification queues (R3) | **Done** | `crmMyDay` `lqe` payload + `/admin/crm/my-day` |
| Deal ↔ traveller pipeline bridge | **Done** | Cross-links on requests + leads pages |
| Regression smoke | **Done** | `npm run smoke:crm` in `backend` |

---

## Legacy / still primary paths

| Area | Status |
|------|--------|
| Deal pipeline UI (`/admin/crm/requests`) | **Production path** for quotes, itinerary, payments |
| Auto-assign, pools, capacity | **Done** — [CRM_AGENT_ASSIGNMENT.md](./CRM_AGENT_ASSIGNMENT.md) |
| SLA cron (deals) | **Done** — needs Pro cron merge |
| Trip ops C1–C7 | **MVP** — ops routes |
| CRM nav screens (staff) | **Wired (MVP)** — Journey hub L1+L2+L3 tabs. Phase 3–8 depth (Q6 margins, FM3 DMC, voucher tab, G1 XP) still outstanding |

---

## API quick reference (CRM v1)

All under ` /api/admin` with admin JWT + `crm` permission unless noted.

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/crm/v1/my-day?scope=me\|team` | My Day payload |
| GET | `/crm/v1/travellers?scope=me\|team` | List (syncs deals first) |
| POST/PATCH | `/crm/v1/travellers`, `/crm/v1/travellers/:id` | Create / update |
| POST | `/crm/v1/travellers/:id/disposition` | Log outcome |
| GET/POST | `/api/internal/crm/automation-tick` | P1 automation cron (secret) |
| GET | `/crm/v1/automations` | AU1 catalogue (77) |
| PATCH | `/crm/v1/automations/:code` | Enable / test mode / AU2 config |
| GET | `/crm/v1/automation-runs` | AU3 run log |
| GET/PATCH | `/crm/v1/message-templates` | AU4 templates |
| GET/POST/DELETE | `/crm/v1/automation-pauses` | Pause per traveller/team/global |
| GET | `/crm/v1/integrations/status` | AU10 channel status |
| POST | `/api/internal/crm/flight-status-webhook` | E9 schedule change ingest (cron secret) |

---

## UI migration (design `crm-v1` → React) — in progress

Staff UI is migrated **screen-by-screen** against `design/crm-v1/*.dc.html` before Phase 3–9 API depth. Track rows in [CRM_V1_SCREEN_MATRIX.csv](./CRM_V1_SCREEN_MATRIX.csv).

| Screen | Design | Route | UI status |
|--------|--------|-------|-----------|
| **01 · My Day** | `Main.dc.html` | `/admin/crm/my-day` | **Migrated (pass 1)** — stat tiles, follow-up card + underline tabs, sidebar tasks/bookings, disposition from queue |
| **04 · Leads list** | `Leads-list.dc.html` | `/admin/crm/leads` | **Migrated (pass 1)** — saved views, filter pills (stub), bulk bar, table chips |
| **06 · Disposition** | `Disposition.dc.html` | drawer | **Migrated (pass 1)** — CRM tokens, channel/outcome pills, status bar |
| **03 · Board** | `Leads-board.dc.html` | `/admin/crm/leads/board` | **Migrated (pass 1)** — stage tabs, filter pills (stub), column chrome, lead cards, drag → disposition |
| **07 · Profile** | `Profile.dc.html` | `/admin/crm/leads/[id]` | **Migrated (pass 1)** — hero, contact actions, composer tabs, timeline, journeys sidebar |
| **08 · Tasks** | `Tasks.dc.html` | `/admin/crm/tasks` | **Migrated (pass 1)** — grouped list rows, detail panel, filters (stub) |
| **09 · Quote builder** | `Quote-builder.dc.html` | `/admin/crm/quotes/[dealId]/build` | **Migrated (pass 2)** — workspace nav, cost/margin + Q6 check on `deal_proposals` |
| **Q2 · Review & send** | `Quote-Send.dc.html` | `/admin/crm/quotes/[dealId]/send` | **Migrated (pass 1)** — traveller preview, channels, send/freeze |
| **Q5 · Versions** | `Quote-Compare.dc.html` | `/admin/crm/quotes/[dealId]/compare` | **Migrated (pass 1)** — version table + margin |
| **Q6 · Approvals** | `Quote-Approval.dc.html` | `/admin/crm/approvals` | **Migrated (pass 1)** — margin queue + approve/reject API |
| **10 · Bookings** | `Booking-payments.dc.html` | `/admin/crm/bookings` | **Migrated (pass 1)** — status chips, Paid/Docs/Partners cols (partners stub), search, urgency rows, journey hub links |
| **11 · Travel Partners** | `Partners.dc.html` | `/admin/crm/partners` | **Migrated (pass 1)** — type pills (FM3 stubs), full table chrome, filter empty-state aside |
| **L1 · Journey hub** | `Journey-Hub.dc.html` | `/admin/crm/journeys/[id]` | **Migrated (pass 4)** — L2/L3 + **Quote** + **Partners & vouchers** tabs; changes/activity stub |
| **L4 · Partners & vouchers** | `Journey-Vouchers.dc.html` | `(hub tab)` | **Migrated (pass 1)** — confirmations table + travel kit gate |
| **L2 · Journey payments** | `Journey-Payments.dc.html` | `(hub tab)` | **Migrated (pass 1)** — KPI strip, schedule, attempts, record-payment aside |
| **L3 · Journey documents** | `Journey-Documents.dc.html` | `(hub tab)` | **Migrated (pass 1)** — traveller checklist from ops stage, review aside (portal upload Phase 4) |
| **A1 · Users** | `Admin-Users.dc.html` | `/admin/crm/settings/users` | **Migrated (pass 1)** — role filters, user table, permissions matrix; invite → `/admin/users` |
| **A2 · Scoring** | `Admin-Scoring.dc.html` | `/admin/crm/settings/scoring` | **Migrated (pass 2)** — parameter table chrome + stage cards + thresholds |
| **A3 · Assignment** | `Admin-Assignment.dc.html` | `/admin/crm/settings/assignment` | **Migrated (pass 1)** — rule cards + live auto-assign save; pools → legacy editor |
| **A4 · SLA** | `Admin-SLA.dc.html` | `/admin/crm/settings/sla` | **Migrated (pass 1)** — targets table + escalation (persisted `site_config`) |
| **A5 · Pipeline** | `Admin-Pipeline.dc.html` | `/admin/crm/settings/pipeline` | **Migrated (pass 2)** — design chrome on existing stage editor |

Shared: `crm-theme.css` chips/tags/segmented tabs; `CrmTravellerQueueList` row layout (avatars, call/WA, log outcome).

---

## Phase 3 — Quotes (**complete**)

| Item | Status | Where |
|------|--------|--------|
| Q3 traveller quote page `/q/[token]` | **Done** | `quotePublic.js`, `GET/POST /api/quotes/public/:token/*`, `frontend/src/app/q/[token]` |
| Public token + expiry on send | **Done** | `sendCrmQuoteVersion` · `crm_quote_versions.public_token` |
| View tracking + change request → `REVISION_REQUESTED` | **Done (MVP)** | first view → deal event + CRM activity |
| Quote options A/B/C + line items | **Done** | `crm_quote_options` · `crm_quote_line_items` from itinerary priced rows · Q6 rollup |
| CRM-native write path | **Done** | `crm/crmQuoteWrites.js` — create/commercial/send/accept/revise; `deal_proposals` legacy mirror only |
| C1–C10 automation handlers | **Done (MVP)** | **C1**–**C10** in `crmAutomationQuotes.js` |
| Q4 revise after change request | **Done (MVP)** | `/admin/crm/quotes/[dealId]/revise` · `POST …/proposals/revise` |
| Q6 margin (version + line floor) | **Done** | `crmQuoteLineItems.js` · option sell/cost · block send if pending |
| Accept gates (expired / superseded) | **Done** | `proposalActionState` (Q3) + `acceptCrmQuoteVersion` (staff) |

---

## Phase 4 — Journey + portal (**complete**)

| Item | Status | Where |
|------|--------|--------|
| L1 journey hub + L2/L3/L4 tabs | **Done (UI)** | `/admin/crm/journeys/[id]` |
| **L5** traveller trip portal | **Done (MVP)** | `/trips/portal/[dealId]` · pay · **Itinerary** + **Travel kit** tabs |
| **L5b** document upload | **Done (MVP)** | Passport / PAN / photo · staff verify in L3 · **90d prune** on automation tick |
| Account → portal link | **Done** | `portalHref` on `/api/auth/trips` |
| Portal pay (deposit links) | **Done (MVP)** | Pending `deal_payments` links on portal Payments tab |
| Changes / Activity hub tabs | **Done (MVP)** | `GET …/changes-feed` · `GET …/activity-feed` |
| Ready-to-travel gate | **Done** | `GET …/gates` · `C4_PRE_DEPARTURE` guard + override reason |
| Journey lifecycle SM | **Done (MVP)** | `crmJourneyState.js` · sync from deal/trip op · `PATCH …/journeys/:id` |
| **AU9** payment schedule | **Done (MVP)** | `crmPaymentSchedule.js` · T-45/30/14 installments · recalc on departure patch |
| **D2–D5**, **D7**, **E1/E3/E6**, **F1–F8** | **Live** | Receipts · travel day · check-in streak · safety · partner T-5 vouchers |
| **On-trip daily check-in** | **Done (MVP)** | `journey_daily_check_ins` · L5 portal card · L6 board chips · **F3** chase after 10:00 IST |
| **FY receipts** | **Done** | `RC-####` per India FY · D3 send hook |
| **Bank transfer verify** | **Done** | `awaiting_verification` → TL verify → receipt |
| **FM3 partner ledger** | **Done (MVP)** | `journey_partner_lines` · L4 tab confirm/voucher |
| **FM6 document rules** | **Done (MVP)** | `crm_fm6_document_rules` · destination resolve + masked PAN filenames |
| Staff upload privacy | **Done** | `storageKeyMasked` · PAN filename masking |
| L5 mobile polish | **Done** | Sticky horizontal tabs on trip portal |

---

## Not started / remaining (PRD phases 5–9)

- Residual **design-only** screens: Q0 flow map, L0 lifecycle map, G3 gamify catalogue, FM7 portal traveller-details (phone)
- Optional **CRM_FLIGHT_STATUS_API_URL** poll partner (webhook ingest is live)

### Shipped in closing pass (2026-12-14)

- **Screen matrix sync** — `node backend/scripts/sync-crm-screen-matrix.mjs` · `repo_status` + `/admin/crm` routes
- **R1/R2/R4 pass 3** — Dash-Admin/TeamLead/TravelExpert KPI labels · capacity section title · assignment table chrome
- **P2 OCR** — `portalDocumentOcr.js` · `journey_portal_uploads.ocr_*` · L3 OCR hints · AU10 `portal_ocr` channel
- **E9 flight webhook** — `POST /api/internal/crm/flight-status-webhook` · tasks + E9 event · AU10 flight channel

### Shipped in FM3 + dashboards slice (2026-12-14)

- **FM3 roster** — `crm_travel_partner_roster` · `GET/POST/PATCH /crm/v1/partners/roster` · add drawer on partners page
- **Bookings partners column** — confirmed/total from `journey_partner_lines` per journey
- **R1 pass 3** — manager KPI strip (qualified %, win %, first response, follow-ups, revenue MTD) on admin dashboard + reports hub

### Shipped in depth slice (2026-12-14)

- **D1, D6, D8–D10** payment automations live (`crmAutomationPayments.js`) · wired on accept, schedule recalc, cancellation approve
- **E2, E4–E5, E7–E10** document automations live (`crmAutomationJourney.js`) · portal verify/reject · FM6 PATCH → E10
- **Cron tick** runs all catalogue `every_tick` / `daily_window` live automations (F4–F8, G/H/I included)
- **G5 fulfilment** — `GET/PATCH /crm/v1/rewards/redemptions` · queue on G4 settings + R2 decision strip

---

## Phase 6–8 shipped (2026-12-14 pass)

| Item | Status | Where |
|------|--------|--------|
| **R1–R4** dashboards | **MVP** | `GET /crm/v1/reports/dashboard` · `/admin/crm/dashboard` · LQE **R3** · `/admin/crm/reports` |
| Funnel + SLA tiles | **MVP** | `crmReports.js` · `computedAt` + 5m staleness hint |
| **G1/G2** performance | **MVP** | `/admin/crm/me/performance` · XP + incentives strip |
| **G4** rules admin | **MVP** | `/admin/crm/settings/gamification` |
| **G6/G7** incentives | **MVP** | `/admin/crm/settings/incentives` |
| XP on disposition/tasks/handoff | **MVP** | `crmGamification.js` hooks |
| **AU2** step builder | **MVP+** | `CrmAutomationStepBuilder` · step kinds + `config.graph` vertical flow |
| **P2 G/H/I hub** | **MVP** | `/admin/crm/settings/automations/p2` |
| **§18 acceptance** | **Done** | `crmIncentiveAcceptanceFixtures.js` · `GET …/incentives/acceptance` · incentives admin panel · `smoke-incentive-acceptance.mjs` in `smoke:crm` |
| Funnel bars (pass 2) | **MVP** | `CrmFunnelBars` on R1 dashboard + reports hub · team table on reports |
| **G1/H1/I1/I2** automations | **Live** | `crmAutomationOps.js` |
| Lead/task/board filters | **MVP** | `CrmFilterSelect` · `travellerFilters.ts` |
| FM3 directory (DMC ledger) | **MVP** | `GET /crm/v1/partners/directory` · partners page |

### Phase 5 pass (2026-12-14)

| Item | Status | Where |
|------|--------|--------|
| **L6** departures | **Done (pass 3)** | Live check-in chips from portal · KPI **x/y checked in today** · FM4 · pass 2 columns |
| **AU6** leave roster | **MVP** | `GET /crm/v1/settings/leave/roster` · grid on availability settings |
| **AU8** holiday import | **MVP** | CSV merge on hours settings |
| **AU9** cancellation tiers | **MVP** | Editable tier table on policies settings |
| **FM4** trip issues | **Done (MVP)** | `crm_journey_trip_issues` · drawer · `POST/PATCH /crm/v1/trip-issues` |
| **H4** issue SLA | **Live** | `runH4TripIssueSla` on automation tick |
| Co-travellers | **Done (MVP)** | `crm_journey_co_travellers` · L3 documents tab |
| **L7** post-trip | **MVP+** | FM8 NPS chips · star ratings · share consent |
| **L8** changes | **MVP** | `/admin/crm/journeys/[id]/changes` · formal change requests |
| Bulk leads | **MVP** | `POST /crm/v1/travellers/bulk` · `CrmLeadsBulkDrawer` |
| **AU3** run log page | **MVP** | `/admin/crm/settings/automations/runs` |
| Incentive payroll CSV | **MVP** | `GET …/incentives/payroll-export` |
| Four-eyes plan live | **MVP** | propose-live + approve endpoints |
| Accrue on **CLOSED_WON** | **MVP** | `deals.transitionDeal` → `accrueIncentiveForWonDeal` |
| **G2/G3/H2/I3–I5** automations | **Live** | `crmAutomationOps.js` |
| **F4–F8**, **G4–G8**, **H3/H5–H8**, **I6–I8** | **Live** | `crmAutomationTravel.js` · `crmAutomationOps.js` · cron tick |
| **R1 admin dashboard pass 2** | **MVP** | `adminOps` on reports API · `CrmAdminDashboard` capacity + routing KPIs |
| **Assign audit pass 2** | **Done** | `assign_latency_ms` · R1 avg time column · B6 handoff rows |
| **R2 decisions pass 2** | **Done** | Bank verify + NPS recovery queue · TL KPI strip |
| **R4 KPI pass 3** | **MVP** | TE metric labels + won tile · gamification strip |

### Phase 9 pass (2026-12-14)

| Item | Status | Where |
|------|--------|--------|
| **AU8** hours & holidays | **MVP** | `crm_business_hours` · `/admin/crm/settings/hours` · syncs auto-assign availability |
| **AU9** policies | **MVP** | `crm_ops_policies` · `/admin/crm/settings/policies` · AU9 offsets via `getAu9InstallmentOffsets` |
| **AU6** leave admin | **MVP** | `crm_leave_admin` · `/admin/crm/settings/availability` · streak pause on OOO |
| **AU10** integrations | **MVP** | `/admin/crm/settings/integrations` (dedicated AU10 page) |
| Holiday → A4 | **Live** | `isCrmHolidayClosedNow` in intake automations |

---

## Related docs

- [CRM_V1_MANUAL_TESTING.md](./CRM_V1_MANUAL_TESTING.md) — step-by-step manual QA (UI pass 1, API, automations)  
- [CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md](./CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md) — phased plan & acceptance tests  
- [CRM_HANDOFF.md](./CRM_HANDOFF.md) — legacy deal pipeline + cron  
- [CRM_V1_DESIGN_SOURCES.md](./CRM_V1_DESIGN_SOURCES.md) — design hierarchy  
- [DEPLOYMENT.md](./DEPLOYMENT.md) — Vercel / Neon canonical
# Ternigo CRM v1 — gap analysis & implementation plan

**PRD:** Ternigo CRM — Product Requirements & Developer Handover · **4 Dec 2026** (build contract)  
**Repo:** `terningo` · **As-of:** Dec 2026 codebase review  

**Related:** [CRM_V1_IMPLEMENTATION_STATUS.md](./CRM_V1_IMPLEMENTATION_STATUS.md) (**live build status + deploy**), [CRM_V1_DESIGN_SOURCES.md](./CRM_V1_DESIGN_SOURCES.md) (**UI canvas + handoff**), [CRM_HANDOFF.md](./CRM_HANDOFF.md) (legacy sales-pipeline MVP), [CRM_AGENT_ASSIGNMENT.md](./CRM_AGENT_ASSIGNMENT.md) (auto-assign today).

**Designs:** **67 screens** in [`design/crm-v1/`](../design/crm-v1/) (imported Dec 2026). Index: [CRM_V1_SCREEN_MATRIX.csv](./CRM_V1_SCREEN_MATRIX.csv). Optional live canvas: [Claude artifact](https://claude.ai/artifact/62hLYdXSxeSwy6hLt3ZMFF).

---

## 1. Executive summary

| Dimension | Today | PRD v1 target | Change level |
|-----------|--------|----------------|--------------|
| **Product scope** | Sales `deals` + proposals + trip ops MVP | Full staff CRM + traveller portal + automations + gamification + incentives | **Large** |
| **Code already useful** | ~10–20% of PRD surface; ~30% of ideas (assign, SLA, scoring hooks) | Reuse and extend | — |
| **Calendar effort (indicative)** | — | **~12–24 engineer-months** full v1 (parallel teams compress calendar) | Multi-quarter program |

**Strategy:** Treat PRD as the contract. **Keep** assignment, capacity, SLA cron patterns, and decoupled sales vs fulfillment. **Introduce** Traveller + Journey as the core model, migrate from `deals`, and build most UI/automation/incentive subsystems net new.

---

## 2. Magnitude of change (by layer)

| Layer | What exists | What PRD requires | Change |
|-------|-------------|-------------------|--------|
| **Domain model** | `deals`, inquiries/bookings, `trip_operations`, `deal_proposals` | Traveller, Journey `J-YYYY-NNN`, Quote `Q-*`, Activities, Tasks, Payments, Documents, Partners, Audit, XP, incentives | **High** — new tables + migration |
| **Pipeline** | Deal statuses (`NEW_INGESTED` … `CLOSED_*`) | Stages: Pre-qualified / Qualified / Customer + disposition on every change | **High** — taxonomy + disposition engine |
| **RBAC** | `admin_permissions` + `crm` flag | Admin, Team Lead, LQE, Travel Expert + matrix §2; 403 + hidden nav | **Medium–high** |
| **Staff UI** | ~8 routes under `/admin/crm/*` | 67 screens; role-specific sidebars §2 navigation rules | **Very high** |
| **Quotes** | `deal_proposals`, itinerary options | Frozen versions A/B/C, Q6 approval, Q3 traveller page, acceptance gates | **High** |
| **Post-booking** | `trip_operations` C1–C7 | Journey gates §8, L1 hub, T-n, documents, partners, kit | **High** (merge/replace ops model) |
| **Portal** | Traveller account, booking flows | L5 portal, quote links, FM7/FM8 | **High** |
| **Automations** | `dealSla.js` cron | 77 automations + engine AU1–AU3 | **Very high** |
| **Gamification / incentives** | None | §13–14, G1–G7, acceptance examples Meera/Kabir | **Very high** |
| **Admin settings** | Site admin users + CRM assign config | A1–A5, AU*, grouped settings menu + audit | **High** |
| **Integrations** | Inquiry ingest, Razorpay partial | AU10 multi-channel, WhatsApp templates, bank feed, OCR (P2) | **High** |

---

## 3. What to reuse (do not throw away)

| Asset | Location | PRD mapping | Notes |
|-------|----------|-------------|--------|
| Auto-assign, pools, capacity | `crmAutoAssign.js`, `crmAssignmentPools.js`, `crmAgentCapacity.js` | §5 assignment (extend rules 1–4) | Add LQE pool, language, 2h handoff accept, assignment reason on Traveller |
| After-hours / shift cut-off | `crmAgentAvailability.js` | §5, §10 AU8 | Align timers with PRD SLAs (30m/45m first contact) |
| Lead scoring logic | `leadScore.js` | §5 A2 | Replace tier bands with admin 0–100 weights; keep normalisers |
| Follow-up validation | `dealStateMachine.js`, `deals.js` | §4, §6 | Evolve into disposition-required transitions |
| SLA worker pattern | `dealSla.js`, `internalRoutes.js` cron | §10 | Retune rules; feed automation engine later |
| Proposals / payments sketch | `dealProposals.js`, `deal_payments`, Razorpay | §7, §8 L2 | Map to Quote version + Journey payments |
| Ops pipeline idea | `trip_operations`, `tripOperationStateMachine.js` | §8 (partial) | Fold into Journey lifecycle or bridge during migration |
| CRM shell | `CrmAppShell.tsx` | §2 shells | Replace nav with **one definition per role** + `aria-current` rules |
| Customer search | `customerSearch.js` | §5 duplicate check | Replace with Traveller dedupe (E.164) |

---

## 4. Structural mismatches (decide in Phase 0)

### 4.1 Traveller + Journey vs `deals`

- **PRD:** One Traveller (unique phone/email); many Journeys; pipeline stage/status on Traveller until Customer.
- **Repo:** One `deals` row per inquiry/booking source with embedded contact fields.

**Decision:** Add `travellers`, `journeys`, `journey_sequences` (and `deal_id` / `legacy_deal_id` FK during migration). Pipeline fields live on **Traveller** until booking; post-acceptance state on **Journey**.

### 4.2 Sales status machine vs PRD stages

| Repo (`dealStateMachine`) | PRD (§4) |
|---------------------------|----------|
| `NEW_INGESTED` | Pre-qualified: Untouched |
| `DISCOVERY_PENDING` / `QUOTE_*` | Qualified: Discovery → … → Negotiating |
| `CLOSED_WON` | Booked + Customer |
| `ON_HOLD` | On hold (Qualified) or nurture |

Provide **mapping table** in migration script and dual-read period if needed.

### 4.3 Permissions

- Extend `admin_users` (or new `crm_users`) with: `crm_role`, `employment_type`, `team_id`, `buddy_id`, `monthly_salary` (encrypted), `incentive_plan_id`.
- Middleware: `requireCrmCapability(cap)` on every `/api/crm/*` route; matrix from PRD §2.

### 4.4 Disposition vs communications

- New **`dispositions`** (or Activities with type disposition) required on **every** status change API.
- Block: PATCH status, transition, bulk, task-complete without disposition payload.

### 4.5 Navigation (PRD §2 — updated Dec 2026)

- Single nav config per role; **one** `aria-current="page"`.
- Parent highlighting: Journey-* → Bookings; Quote-* → Quotes; Profile/New lead → leads item; Admin-* → settings submenu.
- Top bar: search + notifications + **+ New lead** (Admin: **+ Invite user**); orange primary only when screen has no other primary.
- **Q24:** Quotes list not designed — until built, **Quotes** nav opens quote builder (document in UI).

---

## 5. Module gap checklist (PRD § → repo)

| PRD | Module | Status | Priority |
|-----|--------|--------|----------|
| §2 | Roles, sidebars, permission matrix | Not built | P0 |
| §3 | Full entity model + audit | Fragment | P0 |
| §4 | Pipeline, board/list, disposition FM06 | Partial | P0 |
| §5 | Intake channels, LQE R3, handoff R5, scoring A2 | Partial | P0 |
| §6 | Tasks FM1, My Day 01 | Partial | P0 |
| §7 | Quote builder Q0–Q6, traveller Q3 | MVP | P1 |
| §8–9 | Journey hub, gates, portal L5 | Mostly missing | P1 |
| §10 | Automation engine + 77 runs | SLA only | P1–P2 |
| §11 | Form kit FM0 | Ad hoc | P0 |
| §12 | R1–R4, reports 02 | Missing | P2 |
| §13 | XP, badges, G4 | Missing | P2 |
| §14 | Incentives G6/G7 | Missing | P2 |
| §15 | Admin settings A*/AU* | Partial (users, assign) | P1–P2 |
| §16 | NFRs, a11y breakpoints | Not tracked | Ongoing |
| §18 | 67 screens | ~8 CRM screens | P0–P2 |

---

## 6. Legacy deal → PRD mapping (migration reference)

| `deals.status` | Traveller stage | Traveller status (initial map) |
|--------------|-----------------|--------------------------------|
| `NEW_INGESTED` | Pre-qualified | Untouched |
| `DISCOVERY_PENDING` | Qualified | Discovery |
| `QUOTE_IN_PROGRESS` | Qualified | Planning itinerary |
| `PROPOSAL_SENT` | Qualified | Quote sent |
| `REVISION_REQUESTED` | Qualified | Negotiating |
| `PAYMENT_PENDING` | Qualified | Negotiating (Journey: Accepted) |
| `ON_HOLD` | Qualified | On hold |
| `TRIP_DEFERRED` | Pre-qualified or Qualified | TBD (product Q1) |
| `CLOSED_WON` | Customer | Upcoming journey |
| `CLOSED_LOST` | Pre-qualified or Qualified | Lost / Not interested (map `loss_reason`) |

Each migrated row: create/link **Traveller**, optional **Journey** when trip context exists, set `journeys.legacy_deal_id`.

---

## 7. Open questions (PRD §19) — resolve before build

Track decisions in this table (update `Decision` column when product signs off).

| ID | Topic | PRD assumption | Blocks | Decision |
|----|--------|----------------|--------|----------|
| Q1 | Pipeline statuses | As §4 | Leads | _TBD_ |
| Q2 | Disposition outcomes | As §4 | Leads | _TBD_ |
| Q3 | SLAs + scoring weights | 30m / 24h / 12h; weights §5 | Leads, automation | _TBD_ |
| Q4 | Multi-currency | INR only | Quotes | _TBD_ |
| Q5 | Payment schedule | 25% deposit, balance T-30 | Journeys | _TBD_ |
| Q8 | Approval limits | >10% discount, <8% margin | Quotes | _TBD_ |
| Q9 | LQE sees quotes | No | Permissions | _TBD_ |
| Q10 | Cancel/refund/TCS | Placeholders | Journeys | _TBD_ |
| Q11 | Bank transfer verifier | Team Lead | Payments | _TBD_ |
| Q12 | Integration vendors | Vendor-neutral | AU10 | _TBD_ |
| Q16 | Quote accept OTP | Yes | Quotes | _TBD_ |
| Q17 | Co-traveller portal | Docs only | Portal | _TBD_ |
| Q18 | Pay after exit | Yes when trips return | Incentives | _TBD_ |
| Q22 | Incentive rates | As §14 table | Incentives | _TBD_ |
| **Q24** | Quotes list screen | Opens builder until designed | Quotes nav | _Assume PRD_ |

---

## 8. Implementation plan (phased)

Phases follow PRD §18 suggested build order. Each phase ends with **testable outcomes** and updates to this doc.

### Phase 0 — Foundations (4–6 weeks, 2+ engineers)

**Goal:** CRM v1 skeleton: roles, Traveller/Journey schema, audit, shell, form kit.

| Workstream | Deliverables |
|------------|--------------|
| **Design** | Map `design/crm-v1/ds/ternigo/tokens.json` into frontend; FM0 from `Form-Patterns.dc.html`; matrix in [CRM_V1_SCREEN_MATRIX.csv](./CRM_V1_SCREEN_MATRIX.csv) |
| **Data** | Tables: `teams`, `crm_users` fields, `travellers`, `journeys`, `activities`, `audit_entries`, `tasks` (PRD shape); sequences `J-YYYY-NNN`, `Q-YYYY-NNN` |
| **Migration** | Script: `deals` + inquiries → travellers/journeys; preserve `legacy_deal_id` |
| **Auth/RBAC** | `crm_role` enum; `requireCrmCapability`; 403 on admin settings routes |
| **API** | `/api/crm/v1/travellers`, `/journeys`, `/me`, optimistic locking (`version`) |
| **Frontend** | Role-based `crmNavConfig.ts`; replace `CrmAppShell` nav; FM0 primitives (drawer, dialog, validation on blur); responsive shell 1024+ |
| **Audit** | Append-only writer; hook on † fields |

**Exit criteria:** Admin can invite FM2 user with role; Traveller created with E.164 dedupe; Journey linked; audit row on update.

---

### Phase 1 — Leads pipeline (6–8 weeks)

**Goal:** No dead ends; disposition everywhere; LQE + TE paths.

| Workstream | Deliverables |
|------------|--------------|
| **Pipeline** | Configurable stages/statuses (seed §4); transition API **requires** disposition |
| **UI** | 03 board, 04 list, 06 disposition, 07 profile, 05 new lead drawer |
| **Scoring** | A2 admin weights 0–100; required fields; threshold 50; rescore job |
| **Assignment** | Extend `crmAutoAssign`: rules 1–4, LQE round-robin by language, reason on traveller |
| **Handoff** | R5 assign; B6 2h accept/reassign; star rating + send back |
| **Tasks** | FM1; follow-up complete → disposition; 08 tasks list |
| **My Day** | 01 queue ordering §6 |
| **Jobs** | B7 21:00 no-next-step; B3 five no-answer → Lost |
| **SLA** | Retune `dealSla` → traveller SLA table §10 (30m/45m first contact) |

**Exit criteria:** PRD acceptance tests for disposition, dedupe, assignment reason, LQE 6/6 handoff (manual qualify exception).

**Deprecation:** Route `/admin/crm/requests` reads journeys/travellers; keep deal alias 1 release.

---

### Phase 2 — Automation engine + P1 A/B (4–6 weeks)

**Goal:** Replace one-off cron logic with unified runner; ship intake/qualification automations.

| Workstream | Deliverables |
|------------|--------------|
| **Engine** | `automations`, `automation_versions`, `automation_runs`; idempotent runs; fallback chain |
| **Admin** | AU1 list, AU3 run log (AU2 builder MVP: templates from catalogue JSON) |
| **Templates** | AU4 schema; email fallback when WhatsApp unapproved |
| **P1 automations** | Catalogue A1–A8, B1–B7 from design README (configure as data first) |
| **Controls** | Pause per record/team; test mode |

**Exit criteria:** Auto-reply within 60s (p95); run visible on traveller timeline; duplicate webhook idempotency.

---

### Phase 3 — Quotes (6–8 weeks)

**Goal:** PRD quote lifecycle through acceptance.

| Workstream | Deliverables |
|------------|--------------|
| **Model** | `quotes`, `quote_versions`, `quote_options`, line items; freeze on send |
| **UI** | 09/Q0–Q2, Q4–Q5; Q6 approval queue |
| **Traveller** | Q3 signed link; view tracking; change request + 12h SLA |
| **Rules** | >10% / <8% margin; negative margin admin approval |
| **Bridge** | Migrate `deal_proposals` → quote versions |
| **Automations** | C1–C10 (after engine) |
| **Q24** | Nav: Quotes → builder; optional minimal list if design lands |

**Exit criteria:** Send locks version; expired/superseded accept blocked; approval required before send.

---

### Phase 4 — Journey lifecycle + portal (8–10 weeks)

**Goal:** Gates §8, payments, documents, partners; traveller portal §9.

| Workstream | Deliverables |
|------------|--------------|
| **Journey SM** | Planning → … → Closed + Amended/Cancelled |
| **Gates** | Ready-to-travel checklist; admin override + reason |
| **Payments** | Schedule AU9; Razorpay + bank transfer verification; receipts FY sequence |
| **Documents** | FM6 rules; L3 + L5b upload; masking; 90-day delete job |
| **Partners** | FM3, L4 confirmations, vouchers |
| **Portal** | L5 phone/desktop; extend traveller auth OTP |
| **Ops bridge** | Map or retire `trip_operations` into Journey status |
| **Automations** | D*, E*, F* P1 subset |

**Exit criteria:** Cannot reach Ready to travel with open gate; T-n recalc on departure change; portal pay + upload.

---

### Phase 5 — Post-trip, changes, departures (4–6 weeks)

| Workstream | Deliverables |
|------------|--------------|
| **UI** | L6, L7, L8, FM4, FM8 |
| **Logic** | Amendments A1…; cancellation tiers (after Q10); issues + on-call |
| **Automations** | G*, H* P1 |

---

### Phase 6 — Dashboards & reports (4–5 weeks)

| Workstream | Deliverables |
|------------|--------------|
| **UI** | R1–R4, 02 reports |
| **Data** | Funnel from activities; live tiles &lt;5m stale timestamp |
| **Automations** | I-series internal |

---

### Phase 7 — Gamification (4–5 weeks)

| Workstream | Deliverables |
|------------|--------------|
| **XP engine** | Events, caps, reversal; G4 admin rules |
| **UI** | G1, G2, G3, G5 strips on R3/R4 |
| **Mechanics** | Levels, missions, streaks (pause on leave), leaderboard, kudos |

**Exit criteria:** Leaderboard shows no money; leave pauses streaks.

---

### Phase 8 — Incentives (5–7 weeks)

| Workstream | Deliverables |
|------------|--------------|
| **Model** | Plans, versions, lines, payout runs |
| **Engine** | Salaried + part-time; allocation per Journey; clawbacks |
| **UI** | G6, G7; performance earnings on G1/G5 |
| **Governance** | Four-eyes on live plan; payroll export |
| **Tests** | Meera ₹15,785; Kabir ₹48,500; threshold edge cases §18 |

---

### Phase 9 — Admin settings polish + P2 (ongoing)

- Full A1–A5, AU6–AU10; holiday calendar; leave FM5; integration status dashboard.
- P2 automations, OCR, rewards store, remaining screens.

---

## 9. Suggested team parallelization

```mermaid
flowchart LR
  subgraph P0[P0 Foundations]
    Data[Data + migration]
    RBAC[RBAC + API]
    UI[Shell + FM0]
  end
  subgraph P1[P1 Leads]
    Pipe[Pipeline + disposition]
    LQE[LQE + handoff]
  end
  subgraph P2[P2 Quotes]
    Quotes[Quote + Q3]
  end
  subgraph P3[P3 Journey]
    Life[Journey + portal]
  end
  subgraph P4[P4 Growth]
    Auto[Automations]
    Dash[Dashboards]
    Game[Gamify + incentives]
  end
  P0 --> P1
  P1 --> P2
  P1 --> Auto
  P2 --> P3
  P3 --> Dash
  P3 --> Game
```

- **Backend-heavy:** Phases 0–2, 4, 8  
- **Frontend-heavy:** Phases 1, 3, 4, 6, 7  
- **Integrations:** Parallel track from Phase 2 (WhatsApp, webhooks)

---

## 10. Acceptance tests mapping (PRD §18)

| Test | First phase that should pass |
|------|------------------------------|
| Disposition on all entry points | Phase 1 |
| 21:00 no next step | Phase 1 |
| Duplicate phone/email | Phase 0–1 |
| Assign + auto-reply 60s | Phase 2 |
| LQE 6/6 handoff | Phase 1 |
| Quote approval + frozen send | Phase 3 |
| Expired/superseded accept blocked | Phase 3 |
| Ready-to-travel gates | Phase 4 |
| Duplicate gateway webhooks | Phase 3–4 (existing Razorpay + harden) |
| T-n recalc | Phase 4 |
| Leave → buddy, streak pause | Phase 7 (routing in Phase 1) |
| Leaderboard no money | Phase 7 |
| Non-admin 403 admin/incentive | Phase 0, 8 |
| Meera / Kabir incentive math | Phase 8 |
| Responsive + keyboard flows | Per-screen in each phase |

---

## 11. Repo file impact (expected)

| Area | Current | v1 direction |
|------|---------|--------------|
| Backend | `deals.js`, `dealStateMachine.js` | `travellers.js`, `journeys.js`, `dispositions.js`; deals → thin legacy adapter then remove |
| Backend | `crmAutoAssign.js` | Keep; call from traveller ingest |
| Backend | `leadScore.js` | `leadScoringConfig.js` + weighted scorer |
| Backend | New | `automations/*`, `xp/*`, `incentives/*`, `audit.js`, `crmAuth.js` |
| Frontend | `app/admin/crm/*` | Reorganize by role routes or shared layout with nav config |
| Frontend | New | `components/crm/forms/*` (FM0), `components/crm/quotes/*`, portal routes |
| Docs | This file | Update phase status each sprint |

---

## 12. Immediate next actions (sprint 0)

1. **Product:** Sign off Q1–Q3, Q8, Q10, Q16, Q22 in §7 table.  
2. **Design:** ~~Export pack~~ **Done** → `design/crm-v1/`. Fix missing font blobs on next export if needed.  
3. **Engineering:** Spike Traveller/Journey schema in `db.js` + migration from 10 sample deals on staging.  
4. **Engineering:** Maintain [CRM_V1_SCREEN_MATRIX.csv](./CRM_V1_SCREEN_MATRIX.csv); set `artifact_verified=yes` per screen after design export or signed artifact review.  
5. **Engineering:** Implement `crm_role` + nav config prototype for Travel Expert vs LQE.  
6. **Deprecate plan:** Document sunset for `/admin/leads` raw view when CRM v1 leads go live.

---

## 13. Document history

| Date | Change |
|------|--------|
| 2026-12-10 | Initial gap analysis + plan from Dec 4 2026 PRD (incl. §2 navigation rules, Q24). |
| 2026-12-10 | Design export imported; 67/67 screens in `CRM_V1_SCREEN_MATRIX.csv`. |
| 2026-12-10 | CRM UI shell migrated: light sidebar, top bar, role nav, `crm-theme.css`, My Day + route stubs. |
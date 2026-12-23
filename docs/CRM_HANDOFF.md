# Ternigo CRM — work summary & handoff

**Purpose:** Single reference for a **new Cursor/agent session** continuing CRM (pipelines, SLAs, request/deal management).  
**Repo:** `~/Documents/terningo` · brand **Ternigo** · admin auth shared with site admin.

**Related docs:** [CRM_V1_IMPLEMENTATION_STATUS.md](./CRM_V1_IMPLEMENTATION_STATUS.md) (**what’s built + deploy**), [CRM_V1_DESIGN_SOURCES.md](./CRM_V1_DESIGN_SOURCES.md) (UI artifact + design pack), [CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md](./CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md) (**PRD v1 gap + phased build plan**, Dec 2026), [DEPLOYMENT.md](./DEPLOYMENT.md) (staging/prod URLs), [NEON.md](./NEON.md) (staging branch = prod snapshot at create time), [SESSION_HANDOFF.md](./SESSION_HANDOFF.md) (itinerary/booking context), [CRM_AGENT_ASSIGNMENT.md](./CRM_AGENT_ASSIGNMENT.md) (agent capacity, auto-assign config, round robin).

> **Note:** This handoff describes the **legacy sales-pipeline MVP** (`deals`). Full **CRM v1** is defined in the Dec 4 2026 PRD; see [CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md](./CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md).

---

## What was built (session summary)

### 1. CRM as a separate admin tool

- CRM is **not** nested inside the white “Site admin” sidebar layout.
- **Own shell:** dark sidebar (`CrmAppShell`), sign out, link back to **Site admin**.
- **Routes:** under `/admin/crm/*` (same admin JWT as `/admin/login`).
- **Site admin entry:** nav item **Open CRM** → `/admin/crm/requests`.

| CRM nav (sidebar) | Path |
|-------------------|------|
| Today's tasks | `/admin/crm/tasks` |
| Request management | `/admin/crm/requests` |
| At risk (team lead) | `/admin/crm/at-risk` |
| Trip operations (C1–C7) | `/admin/crm/operations` |

**Key frontend files:**

| Path | Role |
|------|------|
| `frontend/src/components/admin/crm/CrmAppShell.tsx` | CRM layout + sidebar |
| `frontend/src/components/admin/crm/CrmPage.tsx` | Page title block |
| `frontend/src/components/admin/crm/CrmOverdueGuard.tsx` | Modal if overdue follow-ups exist |
| `frontend/src/app/admin/crm/layout.tsx` | Wraps CRM routes with shell + guard |
| `frontend/src/lib/adminCrmApi.ts` | Deal API client |
| `frontend/src/lib/dealWorkflow.ts` | Status labels, pipeline buckets, badges |

### 2. Evolution: `crm_requests` → `deals` (Phase 0)

**Phase 0** introduced the **lead pipeline** data model aligned with the PRD (sales journey), replacing the first-pass `crm_requests` workflow for new work.

**Postgres tables** (created in `backend/src/db.js` → `initDb()` on API boot):

| Table | Purpose |
|-------|---------|
| `deals` | Lead pipeline record (PRD `deals` object) |
| `deal_events` | Audit trail (status, migration, communications) |
| `deal_communications` | Outbound/inbound touchpoint log |
| `crm_requests` | **Legacy** v0; migrated into `deals`, still in DB |
| `crm_request_events` | Legacy events |

**Deal statuses (state machine):**

`NEW_INGESTED` → `DISCOVERY_PENDING` → `QUOTE_IN_PROGRESS` → `PROPOSAL_SENT` → `REVISION_REQUESTED` → `PAYMENT_PENDING` → `CLOSED_WON` / `CLOSED_LOST`, plus `TRIP_DEFERRED`, `ON_HOLD`.

**Backend modules:**

| File | Role |
|------|------|
| `backend/src/dealStateMachine.js` | Allowed transitions, validation rules, loss reasons, legacy status map |
| `backend/src/deals.js` | CRUD, sync/migrate, transition, communications, tasks |
| `backend/src/crmRequestWorkflow.js` | **Legacy**; largely superseded by deals |
| `backend/src/crmRequests.js` | **Legacy**; still in repo; admin routes no longer primary |

**Ingest:**

- Homepage **journey inquiry** → `createDealFromInquiry()` → `NEW_INGESTED` + default `next_follow_up_at` (+15 min).
- **Booking submit** → `createDealFromBooking()` with status mapped from booking (`PROPOSAL_SENT`, `CLOSED_WON`, `CLOSED_LOST`, etc.).
- **Backfill:** `syncDealsFromLegacy()` on list — imports missing inquiries/bookings; **one-time style** migration from `crm_requests` rows into `deals` (by `source_type` + `source_id` unique index).

**Admin API (deals — current):**

| Method | Path |
|--------|------|
| GET | `/api/admin/crm/workflow` |
| GET | `/api/admin/crm/deals` (`?status`, `?q`) |
| GET | `/api/admin/crm/deals/tasks` (`?assignedTo`, `?overdue=true`) |
| GET | `/api/admin/crm/deals/tasks/overdue-count` |
| GET | `/api/admin/crm/deals/:id` |
| POST | `/api/admin/crm/deals/:id/transition` |
| POST | `/api/admin/crm/deals/:id/communications` |
| PATCH | `/api/admin/crm/deals/:id` |

Deprecated alias: `GET /api/admin/crm/requests` → same list as deals (shape `{ requests }`).

**Deal fields (PRD-aligned, implemented):**

- `status`, `first_contact_made_at`, `next_follow_up_at`, `wake_up_date`, `snooze_note`, `loss_reason`, `sla_breach_count`, `sla_warning_at`, `sla_first_touch_breached_at`, `at_risk_at`, `last_customer_activity_at`, `assigned_to`, `deal_number`, source links (`inquiry_id`, `booking_id`).

### 3. Phase 1 — Follow-up engine (partial PRD)

**Server rules (`validateDealTransition` / `validateActiveDealFollowUp`):**

- Active stages (not `ON_HOLD`, not terminal): **`nextFollowUpAt` must be in the future** on transition.
- `ON_HOLD`: requires **`wakeUpDate`** (future) + **`snoozeNote`**; clears `next_follow_up_at`.
- `CLOSED_LOST`: requires **`lossReason`** from enum (`PRICE_TOO_HIGH`, `COMPETITOR_BOOKED`, `TRIP_CANCELLED`, `UNRESPONSIVE_GHOSTED`, `INVALID_LEAD`, `OTHER`).
- `CLOSED_WON`: no follow-up required.

**Communications:**

- `POST .../communications` — channel (`call` / `whatsapp` / `email`), direction, note.
- First **outbound** sets `first_contact_made_at`.
- If status is `DISCOVERY_PENDING`, first outbound can **auto-transition** to `QUOTE_IN_PROGRESS` (with follow-up time).

**UI:**

- Deal detail: stage change blocked until required fields filled; **Accept lead** (`NEW_INGESTED` → `DISCOVERY_PENDING`).
- **Today's tasks:** chronological by `next_follow_up_at`; overdue filter.
- **Overdue guard:** modal on CRM entry when overdue count &gt; 0 (soft “continue anyway”).

### 8. Phase 2 — SLA worker (implemented)

- **Cron:** `GET /api/internal/crm/sla-tick` every 10 minutes — merge `backend/vercel.cron.pro.json` into `vercel.json` on **Vercel Pro**, or ping the URL from an external scheduler (Hobby allows only **daily** Vercel crons).
- **Auth:** `CRM_CRON_SECRET` or Vercel `CRON_SECRET` (`Authorization: Bearer …`). Dev without secret allowed when `NODE_ENV !== production`.
- **Rules** (`backend/src/dealSla.js`): 15m first-touch warning, 30m reassign to `CRM_DEFAULT_TEAM_LEAD`, 2h past `next_follow_up_at` → `at_risk_at` + `sla_breach_count++`, 5d ghost → `CLOSED_LOST` / `UNRESPONSIVE_GHOSTED`.
- **Auto-assign:** capacity-aware round robin (configurable) — see [CRM_AGENT_ASSIGNMENT.md](./CRM_AGENT_ASSIGNMENT.md). Legacy env: `CRM_AGENT_POOL`.
- **Slack:** optional `CRM_SLACK_WEBHOOK_URL`.
- **UI:** SLA badges on request list; **At risk** nav → `GET /api/admin/crm/deals/at-risk`.

### 9. CRM v1 Phase 0 bridge (travellers + journeys)

- **Backfill:** `node backend/scripts/migrate-crm-phase0-travellers.mjs` (requires `DATABASE_URL`).
- **APIs:** `POST/PATCH /api/admin/crm/v1/travellers`, dedupe check, journeys list/create, activities timeline, `GET /crm/v1/teams`.
- **Admin users:** `crm_role`, `team_id`, `employment_type` on create/update (Team &amp; access UI) with audit rows.
- **UI:** `/admin/crm/leads` traveller list, `/admin/crm/leads/[id]` profile; new lead blocks on duplicate phone/email (409) unless confirmed.
- **Manual deal create** syncs traveller + journey (`J-YYYY-NNN`) when trip fields exist.

### 10. CRM v1 automations & disposition guard (Phase 1)

- **Cron:** `GET /api/internal/crm/automation-tick` every 30 minutes (in `backend/vercel.cron.pro.json`). Same auth as SLA tick.
- **B7 (~21:00 `CRM_B7_TIMEZONE`, default Asia/Kolkata):** Open travellers with no `next_follow_up_at` get a high-priority `B7:` task + system activity; optional Slack summary. Force a run: `?forceB7=1`.
- **B3 (every tick):** Five consecutive `no_answer` disposition outcomes → auto **Lost** via traveller disposition.
- **Stage changes:** `POST /api/admin/crm/deals/:id/transition` runs `prepareAdminDealTransition` — requires `disposition.channel` + `disposition.outcome` in production (`CRM_REQUIRE_DISPOSITION_ON_TRANSITION`, default on when `NODE_ENV=production`). Super-admin may pass `skipDispositionGuard: true`. Local dev: set `CRM_REQUIRE_DISPOSITION_ON_TRANSITION=false`.

**Not implemented yet (PRD Phase 1 gaps):**

- Hard DB `CHECK` constraints (validation is API-only today).
- True “end of shift” hard-stop tied to agent session.
- Weighted round robin (weights column exists; picker not weight-aware yet).

### 4. Ops flowchart (original image) vs current product

The first CRM iteration mirrored a **manual ops flowchart** (`crm_requests` + actions like `take_requirement`, `send_itinerary`). That UI was **replaced** by the **PRD lead pipeline** (`deals` + `transition`). Customer/ops pipeline (`trip_operations` C1–C7) is **not started**.

### 5. Staging vs production data

- **Staging API** uses Neon branch **`staging`** (see [NEON.md](./NEON.md)) — created as a **copy of production at branch creation time**.
- **New writes on staging** go only to staging DB (if `DATABASE_URL` on `ternigo-api-staging` points at staging branch — verify in Vercel).
- CRM **does not pull live prod** at runtime; old prod-like rows on staging are from **DB snapshot + migration/backfill**.
- **CRM list** runs `syncDealsFromLegacy()` which can create `deals` from existing `journey_inquiries` / `journey_bookings` in that database.

### 6. Deploy (staging)

```bash
cd ~/Documents/terningo
bash scripts/deploy-staging.sh
# or: npm run deploy:staging
```

| Staging | URL |
|---------|-----|
| Web | https://ternigo-web-staging.vercel.app |
| API | https://ternigo-api-staging.vercel.app |
| CRM tasks | https://ternigo-web-staging.vercel.app/admin/crm/tasks |
| CRM deals | https://ternigo-web-staging.vercel.app/admin/crm/requests |
| Health | `GET /health` → `database: connected` when Neon configured |

**Notes from deploy session:**

- Vercel CLI uses `--prod` on **staging projects** to update the staging production alias (not prod Ternigo).
- Staging may use **Deployment Protection** (team login).
- API root `/` returns JSON API info (added in `backend/src/app.js`; redeploy API if 404 on `/` only).
- Web build failed once on ESLint `react/no-unescaped-entities` and TS `PIPELINE_BUCKETS` — fixed in `requests/[id]/page.tsx` and `dealWorkflow.ts`.

**Node:** repo has `.nvmrc`; local Node 20.19+ recommended for Vercel CLI 63.x warnings.

### 7. Site admin unchanged

- **Leads & requests** (`/admin/leads`) still shows raw inquiries + bookings (pre-CRM ops view).
- CRM is the dedicated sales pipeline tool going forward.

---

## PRD roadmap (planned, not built)

Reference: user-provided **“CRM Pipelines, SLAs & Follow-Up Engine”** doc in chat (Oct 2026).

| Phase | Scope | Status |
|-------|--------|--------|
| **0** | `deals` + state machine + migrate + ingest | **Done** |
| **1** | Forced follow-up, tasks, communications, UI guards | **Done (API validation; no DB constraints)** |
| **2** | SLA cron (15m / 30m / 2h / 5d), reassignment, Slack, `sla_breach_count` | **Done (Vercel Cron + env agents; no XP)** |
| **3** | Proposal tracking, Razorpay, `CLOSED_WON` handover | **Done (MVP)** |
| **4** | `trip_operations` customer pipeline C1–C7 | **Done (MVP)** |
| **5** | ON_HOLD wake-up job, loss disposition webhooks, XP/gamification | **Not started** |

**Suggested worker approach for Phase 2:** Vercel Cron → `POST /api/internal/crm/sla-tick` (secret); later Inngest/Trigger.dev or Neon Function for richer schedules.

**Architectural mandates from PRD still to enforce:**

- Decoupled **sales** vs **fulfillment** pipelines.
- **No floating leads** at DB layer (optional `CHECK` / trigger).
- Background **escalation** without manager action.

---

## Quick test checklist (staging)

1. Sign in: `/admin/login` (staging `ADMIN_*` on `ternigo-api-staging`).
2. Open CRM → **Request management** — see `DEAL-####` rows after sync.
3. Open a deal → **Accept lead** or change stage with **future** follow-up datetime.
4. Log **WhatsApp/Call** communication → check `first_contact_made_at`.
5. **Today's tasks** — deal appears sorted by follow-up.
6. Submit a **new inquiry** on staging site → new `NEW_INGESTED` deal (staging DB only).

---

## Migrated / legacy data caveat

Deals migrated from `crm_requests` may have **past** `next_follow_up_at`. Agents must **reschedule** via stage transition or PATCH; otherwise tasks show overdue and the overdue modal appears.

---

## Files touched (inventory)

**Backend (new/primary):** `deals.js`, `dealStateMachine.js`, `dealSla.js`, `crmAgents.js`, `internalRoutes.js`, `db.js` (tables), `adminRoutes.js` (CRM routes), `journeyInquiries.js`, `bookings.js` (deal ingest).

**Backend (legacy):** `crmRequests.js`, `crmRequestWorkflow.js`.

**Frontend (CRM):** `app/admin/crm/**`, `components/admin/crm/**`, `lib/adminCrmApi.ts`, `lib/dealWorkflow.ts`, `components/admin/AdminShell.tsx` (Open CRM link).

---

## Open decisions for next session

1. Remove or hide **Leads & requests** once CRM is sole ops entry?
2. **`admin_users` / roles** (Expert vs Team Lead) vs `assigned_to` string?
3. **SLA worker** host: Vercel Cron only vs Inngest from day one?
4. **Rename UI** “Request management” → “Deals” or “Lead pipeline”?
5. **Truncate staging** `deals` / inquiries for clean QA?

---

*Last updated: 2026-10-10 (CRM Phase 0–2; SLA cron + at-risk UI).*

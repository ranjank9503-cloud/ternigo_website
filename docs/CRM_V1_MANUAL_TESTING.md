# CRM v1 — manual testing guide

**Purpose:** Step-by-step checks for everything built so far (Phases 0–2, Phase 1 leads UI, legacy deal pipeline, auto-assign). Use this after a deploy or before a release.

**Companion docs:** [Implementation status](./CRM_V1_IMPLEMENTATION_STATUS.md) · [Agent assignment](./CRM_AGENT_ASSIGNMENT.md) · [Gap & plan (acceptance tests)](./CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md) §10

---

## 1. Environments

| Environment | Frontend | API |
|-------------|----------|-----|
| **Production** | https://www.ternigo.in · https://ternigo-web.vercel.app | https://ternigo-api-one.vercel.app |
| **Staging** | https://ternigo-web-staging.vercel.app | https://ternigo-api-staging.vercel.app |
| **Local** | `http://localhost:3000` (frontend) | `http://localhost:4000` (backend, typical) |

**CRM entry:** sign in at `/admin/login`, then open **CRM** or go directly to `/admin/crm` (redirects to role home, usually **My Day**).

### 1.1 Preconditions

| Check | How |
|-------|-----|
| API up + DB | `GET {API}/health` → `{"ok":true,"database":"connected"}` |
| Admin login works | `/admin/login` with credentials from Vercel env (`ADMIN_USERNAME` / `ADMIN_PASSWORD` on **ternigo-api**) |
| CRM permission | User has **crm** (and usually **deals**) in `/admin/users`; optional **CRM role** column: Travel Expert, LQE, Team lead, Admin |
| Traveller data | First visit to **My Day** or **Leads** triggers deal → traveller sync when Postgres is connected |
| Optional backfill | `DATABASE_URL=… node backend/scripts/migrate-crm-phase0-travellers.mjs` |

**Note:** Production deploy script (`scripts/deploy-production.sh`) may reset admin env vars to defaults unless you override `ADMIN_USERNAME` / `ADMIN_PASSWORD` when deploying.

### 1.2 Test accounts (recommended)

Create **four** users in `/admin/users` to cover nav and permissions:

| Persona | `crm_role` | What to verify |
|---------|------------|----------------|
| **Travel Expert (TE)** | `travel_expert` | My Day, own leads, tasks, disposition, deal requests |
| **LQE** | `lqe` | Qualification queue on My Day, no deal quote UI (403 on deals APIs) |
| **Team lead** | `team_lead` | Team scope on My Day/leads, board default nav, approvals link |
| **CRM admin** | `admin` | All leads, pipeline/scoring/automations settings |

Assign at least one **open deal** to the TE account (via `/admin/crm/requests`) so queues are non-empty.

---

## 2. Automated smoke (optional, before UI)

Run from repo root or `backend/`:

```bash
# No database required — route access, sequences, qualification math, catalogue size
node backend/scripts/smoke-crm-v1-regression.mjs

# HTTP against production or staging (set credentials)
cd backend
ADMIN_USERNAME=… ADMIN_PASSWORD=… npm run smoke:crm:api

# Or point at staging
SMOKE_API_URL=https://ternigo-api-staging.vercel.app ADMIN_USERNAME=… ADMIN_PASSWORD=… npm run smoke:crm:api

# Full backend smoke (auto-assign + regression + API)
npm run smoke:crm
```

**Authenticated API smoke covers:** login, `/me`, pipeline, my-day, travellers, tasks, lead-score settings, deals list.

---

## 3. CRM shell & navigation

**Routes:** all under `/admin/crm/*` inside `CrmAppShell` (sidebar, top bar, mobile nav).

| Step | Action | Expected |
|------|--------|----------|
| 3.1 | Log in as TE | Sidebar shows: My Day, Dashboard, My leads, Quotes, Bookings, Departures, Tasks, Travel Partners; **Me:** performance, availability |
| 3.2 | Log in as LQE | Nav: Qualification queue, All pre-qualified, My tasks (no Quotes/Bookings main items) |
| 3.3 | Log in as team lead | Nav includes Approvals, Team leads (board), Team tasks |
| 3.4 | Log in as admin | Admin settings → `/admin/users` + CRM settings paths |
| 3.5 | Click each nav item | Page loads without console-breaking errors; active item has correct highlight (`aria-current`) |
| 3.6 | Narrow viewport | Mobile CRM nav usable |

**Design reference:** `design/crm-v1/Main.dc.html` (shell); tokens in `frontend/src/styles/crm-theme.css`.

---

## 4. Phase 1 — UI screens (design migration pass 1)

These screens were migrated to match the CRM v1 design pack. Track status in [CRM_V1_IMPLEMENTATION_STATUS.md](./CRM_V1_IMPLEMENTATION_STATUS.md) § UI migration.

### 4.1 Screen 01 — My Day (`/admin/crm/my-day`)

**Design:** `Main.dc.html` · **API:** `GET /api/admin/crm/v1/my-day?scope=me|team`

| Step | Action | Expected |
|------|--------|----------|
| 4.1.1 | Open My Day as TE | Greeting, date line, stat tiles (follow-up / tasks counts) |
| 4.1.2 | Tabs: **Overdue** / **Due today** / **Untouched** | Queue list updates; rows show name, stage chip, follow-up chip, assignee |
| 4.1.3 | **Log outcome** on a row | Disposition drawer opens (see §4.3) |
| 4.1.4 | Call / WhatsApp / email icons | `tel:`, `wa.me`, `mailto:` links with sensible targets |
| 4.1.5 | Sidebar **Tasks** card | Due tasks; link to `/admin/crm/tasks` |
| 4.1.6 | Sidebar **Bookings** strip | Items with “need you” tags where applicable |
| 4.1.7 | Admin or team lead: toggle **Me / Team** | Data refetches; team scope only if role allows |
| 4.1.8 | LQE user | LQE tabs: to qualify / ready for handoff / pending handoff; qualification queue content |

### 4.2 Screen 04 — Leads list (`/admin/crm/leads`)

**Design:** `Leads-list.dc.html` · **API:** `GET /api/admin/crm/v1/travellers`

| Step | Action | Expected |
|------|--------|----------|
| 4.2.1 | Open list | Table with stage chips, score, follow-up, owner |
| 4.2.2 | Saved views: All open, My leads, No next step, Untouched, Hot | Counts on tabs; list filters correctly |
| 4.2.3 | **Board / List** toggle | List ↔ `/admin/crm/leads/board` |
| 4.2.4 | Select rows | Bulk bar appears (actions may be limited — verify no crash) |
| 4.2.5 | Row click / open profile | Navigates to `/admin/crm/leads/[travellerId]` |
| 4.2.6 | **New lead** | `/admin/crm/leads/new` → create → lands on profile |
| 4.2.7 | Filter pills (UI) | **Stub:** disabled or non-functional — do not file as regression unless enabled in a future pass |

### 4.3 Screen 03 — Leads board (`/admin/crm/leads/board`)

**Design:** `Leads-board.dc.html`

| Step | Action | Expected |
|------|--------|----------|
| 4.3.1 | Open board | Stage tabs + Kanban columns with lead cards |
| 4.3.2 | Stage tab filter | Columns/cards reflect selected pipeline stage |
| 4.3.3 | **Untouched** wait chip | Shows for new leads per SLA rules when `createdAt` present |
| 4.3.4 | Drag card to another column | Opens disposition flow / updates stage via disposition (MVP terminal column logic) |
| 4.3.5 | Card click | Opens traveller profile |

### 4.4 Screen 06 — Disposition (drawer)

**Design:** `Disposition.dc.html` · **API:** `POST /api/admin/crm/v1/travellers/:id/disposition`

Open from: My Day queue, profile, board drag, task complete flow.

| Step | Action | Expected |
|------|--------|----------|
| 4.4.1 | Choose channel + outcome pills | CRM-themed pills; validation if required fields missing |
| 4.4.2 | Set **next follow-up** | Traveller `nextFollowUpAt` updates; appears in correct My Day tab |
| 4.4.3 | Save | Drawer closes; parent list refreshes; activity/audit reflected on profile timeline |
| 4.4.4 | Stage change without disposition (deal/traveller) | Transition guard may block — log disposition first (prod default on) |

### 4.5 Screen 07 — Traveller profile (`/admin/crm/leads/[travellerId]`)

**Design:** `Profile.dc.html`

| Step | Action | Expected |
|------|--------|----------|
| 4.5.1 | Hero: name, stage, score, assignee | Matches API traveller record |
| 4.5.2 | Contact actions | Call / WA / email |
| 4.5.3 | Tabs (activity / notes / journeys) | Timeline shows CRM activities; journeys sidebar lists linked journeys |
| 4.5.4 | **Qualification** panel (LQE / pre-qualified) | X/6 fields; handoff when complete (see §5.3) |
| 4.5.5 | **Automation pause** panel | Pause automations for this traveller |
| 4.5.6 | Link to legacy deal | If `dealId` present, bridge to `/admin/crm/requests/[id]` |
| 4.5.7 | Note composer / full documents / LTV | **Pass 1 gaps:** partial or placeholder — note in bug only if PRD-critical |

### 4.6 Screen 08 — Tasks (`/admin/crm/tasks`)

**Design:** `Tasks.dc.html` · **API:** `GET/POST /api/admin/crm/v1/tasks`, `POST .../complete`

| Step | Action | Expected |
|------|--------|----------|
| 4.6.1 | Open tasks | Grouped sections (overdue / today / later) with row styling |
| 4.6.2 | Select a task | Detail panel shows traveller link, due, notes |
| 4.6.3 | **Complete** task | May prompt disposition; task leaves open list |
| 4.6.4 | **New task** (FM1 drawer) | Create task linked to traveller; appears in list |
| 4.6.5 | Filter pills | **Stub** — same as leads list |
| 4.6.6 | Cancel / reassign | **Not full v1** — verify graceful absence or API errors only if exposed |

---

## 5. Phase 1 — Leads pipeline (API behaviour via UI)

### 5.1 New lead & dedupe

| Step | Action | Expected |
|------|--------|----------|
| 5.1.1 | Create lead with phone **+91…** E.164 | Traveller created; journey id `J-YYYY-NNN` when synced |
| 5.1.2 | Create duplicate phone | Dedupe warning / merge UI (`CrmTravellerDedupePanel`); merge combines records |
| 5.1.3 | Manual create without assignee | Auto-assign may run if enabled (§7) |

### 5.2 Scoring & pipeline

| Step | Action | Expected |
|------|--------|----------|
| 5.2.1 | `/admin/crm/settings/scoring` | Edit weights; Hot tier affects “Hot” saved view |
| 5.2.2 | `/admin/crm/settings/pipeline` | Stage list edits; dispositions stay aligned |
| 5.2.3 | Lead score on list/profile | Tooltip / chip reflects configured weights |

### 5.3 LQE qualification & handoff (6/6)

| Step | Action | Expected |
|------|--------|----------|
| 5.3.1 | LQE fills qualification fields on profile | Progress moves toward 6/6 |
| 5.3.2 | At 6/6, handoff action | Handoff drawer/API assigns to TE; B6 automation hook on tick (see automations) |
| 5.3.3 | LQE opens `/admin/crm/requests` deal detail | Should not get full quote workflow if blocked by role |

### 5.4 SLA (30m / 45m)

| Step | Action | Expected |
|------|--------|----------|
| 5.4.1 | Leave lead **untouched** past threshold | SLA fields / chips / automation A5/A6 (verify in AU3 run log after cron) |

### 5.5 Deal ↔ traveller bridge

| Step | Action | Expected |
|------|--------|----------|
| 5.5.1 | On `/admin/crm/requests` list/detail | Link to CRM traveller profile when synced |
| 5.5.2 | On traveller profile | Link back to deal request |

---

## 6. Phase 2 — Automations & templates

| Route | Design | What to test |
|-------|--------|----------------|
| `/admin/crm/settings/automations` | AU1 | 77 automation IDs listed; enable/disable; test mode |
| `/admin/crm/settings/automations/[code]` | AU2 | JSON config for supported codes (e.g. D7 balance MVP) |
| Run log (AU3) | AU3 | Failed runs visible; failure may create CRM task |
| `/admin/crm/settings/templates` | AU4 | Message templates; approved flag for WhatsApp |
| Profile pause panel | AU5 | Pause per traveller |
| Integrations panel | AU10 | `GET /crm/v1/integrations/status` — channel status |

**Manual intake test (staging recommended):**

1. Submit a **website inquiry** or create deal via admin → confirm automation run in AU3 within ~1–2 minutes if cron configured.
2. Set `CRM_WHATSAPP_API_URL` only on env where you intend real sends; otherwise expect stub/log behaviour.

**Cron (Vercel Pro):** `automation-tick` and SLA jobs require `CRM_CRON_SECRET` / `CRON_SECRET` — see [CRM_HANDOFF.md](./CRM_HANDOFF.md).

---

## 7. Auto-assign & agent capacity

**Admin UI:** `/admin/users` → **CRM agents & auto-assignment** and **Routing & pools**.

| Step | Action | Expected |
|------|--------|----------|
| 7.1 | View agent load | Open deals count vs `max_active_leads` |
| 7.2 | New inquiry with auto-assign on | Deal/traveller gets assignee per round-robin / least-load |
| 7.3 | All agents at capacity | Fallback to team lead or unassigned per policy |
| 7.4 | Manual assign on `/admin/crm/requests/[id]` | Over-capacity confirmation when applicable |

Script: `node backend/scripts/smoke-crm-auto-assign.mjs` (part of `npm run smoke:crm`).

---

## 8. Legacy production paths (still primary for quotes & ops)

| Area | Route | Manual focus |
|------|-------|----------------|
| Deal pipeline | `/admin/crm/requests`, `/admin/crm/requests/[id]` | Itinerary, proposals, payments, assignment |
| Customers | `/admin/crm/customers` | Linked from “leads” nav match |
| Bookings | `/admin/crm/bookings` | **Partial UI** — list loads; depth vs design 10 |
| Partners | `/admin/crm/partners` | **Partial UI** — directory MVP |
| Journey hub | `/admin/crm/journeys/[id]` | Lite hub — tabs not full PRD Phase 4 |
| Quotes list | `/admin/crm/quotes` | List/stub vs Q0–Q6 PRD |
| Operations | `/admin/crm/operations`, `/admin/crm/departures` | Trip ops MVP |
| Dashboards | `/admin/crm/dashboard`, `/admin/crm/reports` | R1–R4 not complete — smoke load only |
| Approvals | `/admin/crm/approvals` | Team lead queue |
| Ops tasks | `/admin/crm/ops-tasks` | Team lead |

---

## 9. Phase 0 — Admin & security spot checks

| Step | Action | Expected |
|------|--------|----------|
| 9.1 | Log out; open `/api/admin/crm/v1/travellers` | 401 |
| 9.2 | LQE token: `GET /api/admin/crm/deals` | Blocked (403 or route guard) |
| 9.3 | TE: `GET /api/admin/crm/v1/travellers?scope=team` | 403 without `manage_team_travellers` |
| 9.4 | Edit traveller; open two tabs, stale save | Optimistic locking / version conflict message |
| 9.5 | `/admin/users` invite user with CRM role + team | Reflected in CRM me/agent payload |
| 9.6 | Audit | Profile timeline or audit entries after traveller/admin mutations |

---

## 10. FM0 form kit (shared)

Used in drawers and settings forms.

| Step | Action | Expected |
|------|--------|----------|
| 10.1 | Blur invalid phone/email in new lead | Inline validation (`CrmField`) |
| 10.2 | Open `CrmNewTaskDrawer` / lead drawers | Focus trap, escape closes, CRM drawer styling |

---

## 11. Known limitations (do not treat as deploy blockers)

| Item | Status |
|------|--------|
| Leads/board/task **filter pills** | UI stub (disabled) |
| Board **terminal column** logic | MVP |
| Profile notes composer, documents, LTV | Pass 1 partial |
| Quotes Q6 approval, traveller Q3 | Phase 3 |
| Gamification G1–G7 | Phase 7–8 |
| Full R1–R4 dashboards | Not built |
| Keyboard/responsive parity vs all 67 designs | Per-screen backlog |

---

## 12. Suggested test pass order (30–45 min)

1. Health + optional `smoke:crm:api`
2. TE: My Day → disposition → profile → tasks → complete task
3. Leads list saved views → board drag → back to list
4. New lead → dedupe negative test with second user
5. Legacy deal: requests detail → assignment → link to traveller
6. Admin: automations AU1 + one template AU4; pipeline + scoring
7. LQE: qualification queue + 6/6 handoff (if test users exist)
8. Team lead: team scope + approvals link smoke
9. `/admin/users` agent policy read-only sanity

---

## 13. Filing issues

Include:** environment URL**, **username role**, **traveller/deal id**, **screenshot**, **browser**, and whether **DATABASE_URL** was connected. For API bugs, attach response body and `GET /health`.

**Related automated tests:** `backend/package.json` scripts `smoke:crm`, `smoke:crm:api`.

---

## 14. Browser run log (production)

### 2026-12-14 · `ternigo-web.vercel.app` · `sagar` (admin)

| Check | Result | Notes |
|-------|--------|--------|
| `npm run smoke:crm` | **Pass** | Prod API incl. reports, gamification, incentives, automations, partners |
| Traveller profile / board | **Pass** | Web `dpl_CyM5yMWFvqjmWWXoE1z8VcMkTZ8n` (user-confirmed) |
| Deploy IDs | **Ready** | API `dpl_4rzpfEAAYsn7DAHPZ7j5k6kNRNai` |

### 2026-12-11 · automated browser

**When:** 2026-12-11 · **URL:** https://www.ternigo.in · **User:** `sagar` (admin CRM shell)

| Check | Result | Notes |
|-------|--------|--------|
| Admin login | **Pass** | `/admin/login` → overview with live counts |
| `npm run smoke:crm:api` (prod) | **Pass** | Health, auth, my-day, travellers, tasks, pipeline |
| CRM shell / admin nav | **Pass** | Dashboard, All leads, settings links; `aria-current` on All leads |
| My Day `/admin/crm/my-day` | **Partial** | UI loads; follow-up queue **0** for `sagar` / Me scope; overdue guard cites **61 deals** (deal-based, not traveller queue) |
| Leads list `/admin/crm/leads` | **Pass** (post-deploy 2026-12-11) | Defaults **Team**; **All open · 10**; travellers table populated (~1s API) |
| Leads board `/admin/crm/leads/board` | **Pass** (post-deploy 2026-12-11) | Team scope; stage tabs show counts + cards |
| Profile `/admin/crm/leads/[id]` | **Pass** (slow) | ~15s load: Amrit — contact links, qualification 1/6, journey **J-2026-020**, dedupe list, AU5 pause, **Open deal** |
| Disposition drawer | **Pass** | **Change status** → channel/outcome pills, next follow-up, status select |
| Tasks `/admin/crm/tasks` | **Pass** | CRM v1 tasks empty; **Legacy deal follow-ups (62)** list with links to deals |
| Automations AU1 | **Pass** | Initial “0 loaded” until **Refresh** → **77 loaded**; AU10 integrations panel |
| Deal pipeline `/admin/crm/requests` | **Pass** | Full deal list + stage buckets after load; bridge links to traveller board/list |

**Tips from this run**

- Dismiss **Overdue follow-ups** with **Continue anyway** before clicking header actions (modal blocks clicks).
- Use **Team** scope on list/board if you are admin and **Me** is empty.
- Profile and automations can be **slow on first paint** — wait or hit **Refresh** before failing the test.

---

## Document history

| Date | Change |
|------|--------|
| 2026-12-14 | §14 production deploy + smoke + profile fix verification |
| 2026-12-11 | §14 production browser run log |
| 2026-12-11 | Initial manual testing guide (Phases 0–2, UI pass 1 screens 01/03/04/06/07/08, legacy paths, auto-assign) |
# CRM agent capacity & auto-assignment

How Ternigo decides **who owns a new lead**, how **capacity** is counted, and where **admins configure** agents and assignment policy.

**Related:** [CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md](./CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md) (PRD v1 plan), [CRM_HANDOFF.md](./CRM_HANDOFF.md) (deal pipeline, SLA), [DEPLOYMENT.md](./DEPLOYMENT.md).

---

## Summary

| Topic | Behavior |
|--------|----------|
| **Who is an agent** | Active `admin_users` with CRM permission (or super admin), mirrored into `crm_agents` |
| **Capacity** | Count of deals assigned to the agent whose status is **not** `CLOSED_WON` or `CLOSED_LOST` |
| **Default max** | **25** open leads per agent (global default; overridable per agent) |
| **Auto-assign (default)** | **Round robin** among eligible agents |
| **At capacity** | Skipped for auto-assign; fallback **team lead** (configurable) |
| **Manual assign** | Always allowed; UI confirm + API warning when over capacity |

---

## Admin UI

**Location:** Site admin → **Team & access** (`/admin/users`) → section **CRM agents & auto-assignment**.

Requires **`users`** permission to **edit** policy and per-agent fields. CRM users can **read** agent lists (with load) via deal assignment UI.

**CRM deal detail** (`/admin/crm/requests/[id]`): assignment dropdown shows `load/max` and “at capacity”; saving to an at-capacity agent prompts confirmation.

**Routing UI (Team & access):** Under **Routing & pools** — default pool, **HOT_VIP / WARM / COLD_NURTURE** → pool dropdowns, and **channel overrides** (inquiry vs manual: pool + strategy). Each agent row has a second line for **allowed / excluded destinations** (comma slugs), **allowed lead tiers**, locale, timezone, and shift times.

---

## Data model

### `crm_agents` (Postgres)

Synced from `admin_users` (CRM-capable). Team lead row is synthetic (not a real login).

| Column | Purpose |
|--------|---------|
| `id` | Admin **username** (primary key) |
| `display_name` | From admin profile; updated on sync |
| `is_team_lead` | `true` for fallback assignee (e.g. `team-lead`) |
| `is_active` | Included in lists when true |
| `sort_order` | Round-robin / tie-break order |
| `max_active_leads` | `NULL` = unlimited; new rows get global default on **insert** |
| `auto_assign_enabled` | If false, excluded from auto-assign pool |
| `weight` | Reserved for weighted round robin (UI exists; logic not fully wired) |

**Sync rule (`syncCrmAgentsFromAdminUsers`):** On conflict, updates `display_name`, `sort_order`, and `is_active` for CRM users. Does **not** wipe `max_active_leads`, `auto_assign_enabled`, or `weight` once set by admins.

### Global policy: `site_config` key `crm_auto_assign`

JSON stored when `DATABASE_URL` is set. Defaults (if missing):

```json
{
  "enabled": true,
  "strategy": "round_robin",
  "defaultMaxActiveLeads": 25,
  "applyOn": ["inquiry_ingest", "manual_create"],
  "fallbackWhenAllAtCapacity": "team_lead",
  "skipAgentsAtCapacity": true,
  "allowManualOverCapacity": true
}
```

| Field | Meaning |
|-------|---------|
| `enabled` | Master switch for auto-assignment |
| `strategy` | `round_robin`, `least_load`, or `weighted_round_robin` |
| `defaultMaxActiveLeads` | Applied on **new** `crm_agents` rows; also resolves effective max when per-agent max is `NULL` |
| `applyOn` | `inquiry_ingest` (homepage inquiry → deal), `manual_create` (CRM new lead without explicit assignee) |
| `fallbackWhenAllAtCapacity` | `team_lead` (uses `CRM_DEFAULT_TEAM_LEAD` / `team-lead`) or `unassigned` |
| `skipAgentsAtCapacity` | If true, auto-assign skips agents at/over max |
| `allowManualOverCapacity` | Policy flag; manual PATCH always succeeds, with warnings |

### `crm_round_robin_state`

Row `id = 'default'`, `last_index`: used to advance round robin over the **current eligible** agent list (after capacity filter).

---

## How capacity is computed

```text
active_load(agent) =
  COUNT(deals)
  WHERE assigned_to = agent
    AND status NOT IN ('CLOSED_WON', 'CLOSED_LOST')
```

**Effective max** for an agent:

1. If `crm_agents.max_active_leads` is set → that number  
2. If `NULL` → `crm_auto_assign.defaultMaxActiveLeads` (default **25**)  
3. If global default is `null` → unlimited  

**`atCapacity`** (UI): `active_load >= effective_max` when max is not unlimited.

Manual reassignment uses `excludeDealId` when checking warnings so moving an existing deal does not double-count the same row on the target agent.

---

## Auto-assignment flow

```mermaid
flowchart TD
  A[New lead needs assignee] --> B{Auto-assign enabled?}
  B -->|No| Z[assigned_to empty]
  B -->|Yes| C{Source in applyOn?}
  C -->|No| Z
  C -->|Yes| D[Sync crm_agents from admin_users]
  D --> E[Build eligible pool]
  E --> F{Any eligible?}
  F -->|No| G{fallbackWhenAllAtCapacity}
  G -->|team_lead| H[Assign team lead id]
  G -->|unassigned| Z
  F -->|Yes| I{strategy}
  I -->|least_load| J[Pick lowest active_load]
  I -->|round_robin / weighted*| K[Round robin over eligible ids]
  J --> L[Set deal assigned_to]
  K --> L
  H --> L
```

\*`weighted_round_robin` currently uses the same picker as `round_robin`; event metadata may label it differently until weights are implemented.

### Eligible pool

An agent is eligible for auto-assign when **all** of the following hold:

- `is_active = true`
- `is_team_lead = false`
- `auto_assign_enabled = true`
- Not at capacity (if `skipAgentsAtCapacity` is true)

Eligible agents are sorted by `sort_order`, then `id`.

### Strategies

| Strategy | Selection |
|----------|-----------|
| **round_robin** (default) | Next index in `crm_round_robin_state`, modulo **eligible** count |
| **least_load** | Lowest `active_load`; tie → first by sort order |
| **weighted_round_robin** | Same as round robin today (weights not applied yet) |

### When auto-assign runs

| Entry point | Source key | Code |
|-------------|------------|------|
| Journey inquiry → deal | `inquiry_ingest` | `createDealFromInquiry()` in `backend/src/deals.js` |
| CRM “new lead” without assignee | `manual_create` | `createManualDeal()` in `backend/src/deals.js` |

Explicit `assignedTo` on manual create **bypasses** auto-assign.

Deal **create** events may include metadata: `assignmentReason`, `assignment` (load, strategy context).

---

## Manual assignment

| Action | Behavior |
|--------|----------|
| PATCH deal `assignedTo` | Always saved if valid |
| Over capacity | Response `{ deal, warnings: ["agent_over_capacity"] }` |
| CRM UI | Confirm dialog if target `atCapacity` |

Team lead can be assigned manually from the dropdown (same as before).

**SLA reassign** (`dealSla.js`) is unchanged: breaches can still escalate to team lead via `CRM_DEFAULT_TEAM_LEAD`.

---

## Admin API

Base path: `/api/admin` (admin JWT). CRM routes generally require **`crm`**; **settings mutations** require **`users`** (or super admin).

| Method | Path | Access | Purpose |
|--------|------|--------|---------|
| GET | `/crm/agents` | crm | Assign dropdown: agents + load/max/`atCapacity` |
| GET | `/crm/settings/agents` | crm (read on users page) | Full settings table + policy |
| PATCH | `/crm/settings/agents/:id` | **users** | `maxActiveLeads`, `autoAssignEnabled`, `weight`, `sortOrder`, `isActive` |
| GET | `/crm/settings/auto-assign` | **users** | Policy JSON only |
| PATCH | `/crm/settings/auto-assign` | **users** | Update global policy |
| PATCH | `/crm/deals/:id` | crm | Update assignee; may return `warnings` |

Frontend clients: `frontend/src/lib/adminApi.ts` (settings), `frontend/src/lib/adminCrmApi.ts` (deals/agents).

---

## Backend modules

| File | Role |
|------|------|
| `backend/src/crmAutoAssignConfig.js` | Defaults, normalize, read/write `site_config.crm_auto_assign` |
| `backend/src/crmAgentCapacity.js` | Load counts, `resolveAgentMaxLeads`, capacity checks |
| `backend/src/crmAutoAssign.js` | `pickAssigneeForNewDeal()`, round-robin transaction |
| `backend/src/crmAgents.js` | Sync, `listCrmAgentsForAdmin()`, re-exports assign helper |
| `backend/src/crmAgentSettings.js` | List/patch agents + policy for admin API |
| `backend/src/deals.js` | Wire ingest/manual create + assignment warnings on patch |
| `backend/src/db.js` | `crm_agents` columns migration on `initDb()` |

---

## Local / env fallbacks (no Postgres)

When `DATABASE_URL` is unset:

- Agent **settings UI** is read-only (`fileMode: true`).
- Auto-assign still runs using CRM-enabled users from `backend/data/admin-users.json` or `CRM_AGENT_POOL`.
- Capacity counts use `backend/data/deals.json`.
- Round robin may use random pick among eligible agents (no persisted index).
- Global policy uses in-code defaults (not persisted).

### Environment variables (legacy / ops)

| Variable | Purpose |
|----------|---------|
| `CRM_AGENT_POOL` | Comma-separated usernames if no `crm_agents` rows |
| `CRM_DEFAULT_TEAM_LEAD` | Team lead id (default `team-lead`) |

Prefer **Team & access** policy UI when the database is configured.

---

## Verification

```bash
cd backend
node scripts/smoke-crm-auto-assign.mjs
```

**Manual checks**

1. `/admin/users` — change default max or strategy; save policy.
2. Submit inquiry or create CRM lead — assignee rotates among under-capacity agents.
3. Fill an agent to max — next auto lead skips them or falls back to team lead.
4. Deal detail — assign at-capacity agent; confirm dialog; save succeeds with warning.

---

## Decisions locked for v1

1. Capacity = all **non-closed** deals per assignee.  
2. Settings UI under **Team & access**.  
3. Manual over-capacity allowed with warning (not blocked).  
4. Global default max **25** for new agents unless overridden.

---

## v2 — Routing, capacity semantics, availability

All v2 features are **off or neutral by default** so existing round-robin behavior is unchanged until configured.

### Assignment pools (`crm_assignment_pools`)

Seeded pools: `default`, `senior-hot`, `junior-nurture`. Each agent has `assignment_pool_id` (default `default`).

Routing order for a new lead:

1. Optional **tier → pool** map (`routing.tierPoolMap`, e.g. `HOT_VIP` → `senior-hot`) — empty by default  
2. **Channel rule** (`routing.channelRules[inquiry_ingest|manual_create]`)  
3. `routing.defaultPoolId` (`default`)

Only agents whose `assignment_pool_id` matches the resolved pool (and pass pool tier/level rules) are eligible.

### Per-agent routing fields (`crm_agents`)

| Field | Purpose |
|--------|---------|
| `allowed_destinations` / `excluded_destinations` | Slug/label allow or block lists |
| `allowed_lead_tiers` | Empty = all; else must match scored tier (`HOT_VIP`, `WARM`, `COLD_NURTURE`) |
| `agent_level` | `junior` \| `senior` \| `any` — used with pool `min_agent_level` |
| `locale` | Optional locale filter when `routing.matchLocale` is true |
| `shift_start` / `shift_end` | Agent shift override (org shift used if blank) |
| `ooo_from` / `ooo_to` | Excluded from auto-assign when now ∈ range |

Lead **tier** for routing is scored **before** assign via `scoreDealInput()` on ingest payload.

### Capacity semantics (`autoAssign.capacity`)

| Setting | Default | Effect |
|---------|---------|--------|
| `countMode` | `all_non_closed` | Or `active_pipeline` using `activePipelineStatuses` |
| `statusWeights` | `ON_HOLD`/`TRIP_DEFERRED` = 0.5 | Multiplier on load per deal |
| `leadTierWeights` | HOT 1.5, WARM 1, COLD 0.5 | Incoming + existing deal weighting |
| `reservedHeadroom` | `0` | Non–VIP auto-assign uses `max - headroom` |
| `reservedMinLeadTier` | `HOT_VIP` | Tier that may use full cap when headroom &gt; 0 |
| `ingestCapPeriod` / `ingestCapMax` | `none` | Cap **new** ingests per agent per day/week |

**Load** shown in admin is **effective load** (weighted), not raw deal count.

### Time & availability (`autoAssign.availability`)

| Setting | Default | Effect |
|---------|---------|--------|
| `enabled` | `false` | Org shift + weekend gate on auto-assign |
| `timezone` | `Asia/Kolkata` | Window evaluation |
| `shiftStart` / `shiftEnd` | 09:00–21:00 | Outside → `outsideShiftAction` |
| `weekendDays` | Sun/Sat | Weekend → `weekendAction` |

Actions: `team_lead`, `unassigned`, or `none` (continue assigning).

### Round-robin per pool

`crm_round_robin_state.id` is the **pool id** (not only `default`), so each pool rotates independently.

### Backend modules (v2)

| File | Role |
|------|------|
| `crmAssignmentPools.js` | Pool list + seed |
| `crmAgentRouting.js` | Destination, tier, pool, locale filters |
| `crmAgentAvailability.js` | Shifts, OOO, after-hours |
| `crmAgentRow.js` | Agent row mapping + column list |

### API

`GET /api/admin/crm/settings/pools` — list assignment pools.

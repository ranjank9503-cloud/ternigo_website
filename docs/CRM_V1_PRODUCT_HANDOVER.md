# Ternigo CRM v1 — what’s built (product handover)

**Date:** 14 December 2026  
**Audience:** Product, ops, leadership (non-technical)  
**Technical inventory:** [CRM_V1_WORK_COMPLETED.md](./CRM_V1_WORK_COMPLETED.md)  
**Engineering checklist:** [CRM_V1_IMPLEMENTATION_STATUS.md](./CRM_V1_IMPLEMENTATION_STATUS.md)

---

## One-line summary

We have a **production staff CRM** and **customer-facing trip portal + public quote links** on **www.ternigo.in** that cover the **full lead-to-trip spine**: My Day, qualification, handoff, automations, quotes (build → approve → send → customer accept), post-booking journey hub, payments/documents/partners, departures, reporting dashboards, and **first versions** of gamification and incentives.

**Honest scope:** Roughly **three quarters (~75%)** of the full CRM v1 PRD is live as **MVP or better**. What’s left is mainly **four optional map/catalogue screens**, **pixel polish** on some filters, and **retiring the older “deal request” screen** as the only place for itinerary work.

---

## Where to log in

| Who | URL |
|-----|-----|
| **Staff (admin)** | https://www.ternigo.in/admin → **CRM** |
| **Traveller (trip portal)** | Link from account / expert — `/trips/portal/[trip]` |
| **Traveller (quote)** | Magic link from expert — `/q/[token]` |

Production API is connected to **Postgres (Neon)**. Last deploy **14 Dec 2026**.

---

## The roadmap in phases (plain English)

| Phase | What it means | Status |
|-------|---------------|--------|
| **0 — Foundations** | Roles, traveller & journey records, audit, CRM design system | **Done** |
| **1 — Leads** | My Day, board, profiles, dispositions, tasks, LQE qualify & handoff | **Done** (deal **Requests** still used alongside for heavy work) |
| **2 — Automations** | System runs follow-up rules; admins control, log, pause | **Done** — intake + quote + journey + travel rules on scheduler |
| **3 — Quotes** | Build, Team Lead approval, send frozen version, customer page | **Done (MVP+)** — `/q` link, options A/B/C, revise flow |
| **4 — Journey & portal** | After booking: checklist, pay, upload docs, partners; **customer app** | **Done (MVP+)** — journey hub + **trip portal** live |
| **5 — After booking** | Departures, issues, feedback, changes/cancel | **MVP live** — not every legal/amendment edge case |
| **6 — Reports** | Manager, Team Lead, LQE, Expert dashboards | **MVP live** — R1–R4 + reports hub |
| **7 — Gamification** | XP, levels, rewards (separate from pay) | **MVP live** — not full “missions catalogue” screen (G3) |
| **8 — Incentives** | Commission plans and earnings | **MVP live** — plans, accrual on won deals, payroll export; §18 test cases pass in automation |
| **9 — Polish** | Shifts, holidays, policies, integrations, OCR | **MVP+** — AU6–AU10 settings; passport OCR hints; flight webhook for ops |

---

## Who can use what today

| Role | Capabilities |
|------|----------------|
| **Travel Expert** | My Day, leads, board, tasks, profiles, **sales dashboard (R4)**, quotes workspace, bookings, journey hub, performance & XP strip, deal **Requests** for itinerary/Razorpay |
| **Lead Qualification Expert** | My Day (LQE queues), qualify, hand off — blocked from full deal/quote screens by design |
| **Team Lead / Admin** | **R1/R2 dashboards**, approvals (handoffs, **quote margin**), bank verify & recovery queues, automations & templates, scoring/pipeline/SLA, users, incentives plans |
| **Ops** | Trip operations board, journey documents/payments tabs, departures |
| **Traveller** | **Trip portal** — pay, upload passport/PAN/photo, itinerary, travel kit, **daily check-in** on trip; **quote page** without staff login |

---

## Features delivered (by product area)

### Daily workspace

- **My Day** — overdue, due today, untouched, LQE queues, bookings that need you.  
- **Tasks** — create follow-ups; complete with disposition when required.  
- **Dashboards** — **R1** (company), **R2** (team decisions), **R3** (LQE), **R4** (expert sales KPIs) on `/admin/crm/dashboard`.  
- **Reports hub** — funnel and team snapshot on `/admin/crm/reports`.

### Leads & pipeline

- List, **kanban board**, traveller profile, timeline, merge duplicates.  
- **Disposition** required on pipeline moves (configurable).  
- **Lead scoring** — admin weights and rescore.  
- **Handoff** LQE → Travel Expert with approvals.

### Automations

- **77 automations** catalogued; **most customer-facing rules are live** (welcome, SLA, no-answer, quotes chase, payments, documents, travel day, post-trip, internal health).  
- Admins: on/off, test mode, templates, **run log**, pause per traveller.  
- Optional **WhatsApp** when API URL and templates are configured.

### Quotes

- Builder, **A/B/C options**, cost/margin, **Team Lead approval (Q6)** before send.  
- Send **locks** version; customer opens **`/q/[token]`** — view tracking, pick option, accept or request changes.  
- **Revise** flow for experts after change request.  
- Quote automations (reminders, expiry, nudges) run on schedule.

### Bookings, journey, portal

- **Bookings** list with status and partner column.  
- **Journey hub** — ready-to-travel gate, payments, documents (with **OCR hints** for staff), partners/vouchers, activity & changes.  
- **Traveller portal** — payments, uploads, itinerary, travel kit, check-in.  
- **Departures** board with who checked in today.  
- **Post-trip** and **changes** workspaces on journey.  
- **Trip issues** drawer for on-trip problems.

### Partners

- **Travel partners** directory + **FM3 roster** (add DMC/flights/etc.).  
- Partner lines on journey **L4** tab.

### Motivation & pay (separate screens)

- **XP, levels, leaderboard strip** on expert dashboard — **no commission on leaderboard**.  
- **Incentive plans** admin, earnings on performance page, **payroll export**.  
- Rewards fulfilment queue for team leads.

### Admin settings (expanded)

- Users, assignment, scoring, pipeline, SLA.  
- **Availability & leave**, **hours & holidays**, **policies** (cancellation tiers).  
- **Integrations** status (WhatsApp, Slack, flight feed, OCR).

### What we still use from the older CRM (on purpose)

- **Deal requests** — detailed itinerary editing and some payment flows.  
- **Trip operations** — ops C1–C7 pipeline.  
- CRM **links** to these rather than forcing one broken migration.

---

## Design & UX

- **67 screens** in design library; **60+ implemented** to MVP or pass 2–3 quality on real routes.  
- **Four screens** remain **documentation-only** (flow maps / catalogue) — not separate product pages.  
- Shared CRM look: chips, drawers, role-based navigation.

---

## What’s **not** done yet (share with roadmap)

1. **Q0, L0, G3, FM7** — visual map/catalogue screens only in design, not in app.  
2. **Pixel-perfect** every screen vs design (some filter bars are placeholders).  
3. **One path only** — experts still need **Requests** for part of itinerary/payment work.  
4. **Production flight API polling** and **WhatsApp** — need vendor keys in production.  
5. **Full PRD depth** on gamification missions catalogue, expert monthly revenue targets on dashboard, every cancellation/amendment rule.

---

## Risks & limitations

- **Two linked systems:** traveller/journey in CRM + **deal** for money/itinerary — follow hub links.  
- **LQE** cannot open all quote screens — by design unless product changes it.  
- **OCR** helps staff review; it does **not** auto-approve documents without human verify.

---

## Suggested demo (20 minutes)

1. **My Day** → disposition on a lead.  
2. **Board** → move stage.  
3. **Traveller profile** → qualification → **handoff** → **Approvals** as Team Lead.  
4. **Quotes** → builder → trigger **Q6** → approve → **send** → open **`/q/...`** in incognito.  
5. **Bookings** → **Journey hub** → payments & documents (show OCR line if upload exists).  
6. **Traveller portal** → upload / pay / check-in (if sample trip).  
7. **Dashboard** as admin (R1) and expert (R4).  
8. **Settings → Automations** → run log.  
9. Briefly show **Requests** still used for itinerary depth.

---

## Where to go deeper

| Document | Use |
|----------|-----|
| [CRM_V1_WORK_COMPLETED.md](./CRM_V1_WORK_COMPLETED.md) | Full technical inventory for eng / vendors |
| [CRM_V1_IMPLEMENTATION_STATUS.md](./CRM_V1_IMPLEMENTATION_STATUS.md) | Day-to-day build checklist |
| [CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md](./CRM_V1_GAP_AND_IMPLEMENTATION_PLAN.md) | Original phased plan |
| [CRM_AGENT_ASSIGNMENT.md](./CRM_AGENT_ASSIGNMENT.md) | How leads get assigned |

---

*Behaviour as of the date above. For deploy IDs and API modules, see WORK_COMPLETED §11.*
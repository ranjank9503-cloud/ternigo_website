# Ternigo — session handoff (itinerary, pricing, sample data)

**Read this file at the start of a new agent session** when working on booking/itinerary/admin/pricing for this repo.  
(Cursor: `@docs/SESSION_HANDOFF.md` or open this path directly.)

**CRM (pipelines, deals, SLAs, staging):** see **[CRM_HANDOFF.md](./CRM_HANDOFF.md)**.

**Repo path:** `~/Documents/terningo` (brand **Ternigo**).  
**Not** the `udaymitra/repo` workspace unless explicitly switched.

---

## Stack & deploy

| Layer | Tech |
|--------|------|
| Frontend | Next.js (`frontend/`) |
| Backend | Express API on Vercel (`backend/`) |
| Database | Neon Postgres |
| Deploy | Vercel team **`ternigo`** |

```bash
cd ~/Documents/terningo && npm run dev          # API :4000, web :3000
cd ~/Documents/terningo && npm run deploy      # frontend + backend
cd ~/Documents/terningo && npm run deploy:backend
cd ~/Documents/terningo && npm run deploy:frontend
```

**Local API URL:** `frontend/.env.local` may point at production; check before debugging localhost.

**Preview routes:**

- Traveler booking: `/book/thailand` (duration **8 - 12 Days**)
- Admin: `/admin` → packages, itineraries, itinerary library

---

## Features implemented (chronological themes)

1. **Deploy scripts** — npm deploy targets with `--scope terningo`.
2. **Itinerary model & UI** — Included vs optional add-ons, meal types, leisure slots, segment headers, route sidebar, trip includes, day-by-day grid (reference-style layout).
3. **Itinerary library** — Reusable items; admin list + edit; pick from library in day editor.
4. **Sample Thailand package** — Full template in JSON + seed scripts (DB direct or production admin API).
5. **UI layout fixes** — `ItineraryDetailView` grid (`min-w-0`, 2-col, full-day span, `<img>` for Unsplash).
6. **Pricing** — Package base price + per add-on price; estimated total shown to user; admin fields; booking payload totals.

---

## Data model (high level)

### Activities (`ItineraryActivity`)

- `inclusion`: `"included"` | `"optional"` (add-on, excluded from base package)
- `mealType`, `timeSlot`, `time`, `title`, `description`, `image`
- `leisure`, `selected` (traveler opt-in for optional items during booking)
- **`price`**: number, **INR**, for optional add-ons only

### Itinerary template metadata

- `segments`, `route`, `tripIncludes`
- Days may reference `segmentId` for location blocks

### Catalog / destinations

- **`packagePrice`**: base package price (INR)
- **`priceCurrency`**: typically INR

### Bookings (submit payload)

- **`packagePrice`**, **`estimatedTotal`** (base + selected add-on prices)

---

## Pricing behavior (traveler)

Logic lives in `frontend/src/lib/pricing.ts`:

- **`computeItineraryTotal(packagePrice, days)`** → `{ base, addOns, total }`
- Add-ons count only when: `inclusion === "optional"` **and** `selected === true` **and** `price > 0`
- **`formatInr`** for display

**UI:**

- `frontend/src/components/booking/ItineraryPriceSummary.tsx` — summary block
- `ItineraryDetailView.tsx` — prices on optional activities + summary header
- `BookingWizard.tsx` — “Package from …”, sidebar total, submit includes totals

---

## Admin surfaces

| Area | Path / file | Pricing |
|------|-------------|---------|
| Package price | `frontend/src/app/admin/packages/[editKey]/page.tsx` | **Package price (INR)** → `packagePrice` |
| Day editor | `frontend/src/components/admin/ItineraryDayEditor.tsx` | Optional block uses **`showPrice`** → **Add-on price (INR)** |
| Library | `frontend/src/app/admin/library/page.tsx` | Price column + edit field when inclusion is optional |
| Template meta | `ItineraryTemplateMetaEditor` (segments, route, trip includes) | — |

Library items: `activityFromLibrary` copies `price` when adding to a day.

---

## Backend (normalization & API)

Key files (under `backend/src/`):

- `destinations.js` — template bundle, `buildItineraryPublic`, `packagePrice` on destination
- `catalog.js` — persist `packagePrice`
- `itineraryMeta.js` — normalize activity/template fields including **`price`**
- `itineraryLibrary.js` — library items include **`price`** when set
- `bookings.js` — booking fields for package price / estimated total
- `app.js` — itinerary responses expose `packagePrice` / `priceCurrency`

Shared JSON seed data:

- `backend/data/catalog.json`
- `backend/data/itinerary-templates.json`

---

## Sample Thailand data

**Catalog** (`catalog.json`):

- Showcase Thailand package includes **`packagePrice`: 124999** (INR)

**Template** (`itinerary-templates.json`):

- 10-day structure with segments, route, optional activities
- Optional activities include sample **`price`** values, e.g.:
  - Sunset catamaran — 8500
  - James Bond Island speedboat — 7200
  - Phi Phi viewpoint hike — 2500
  - Ao Nang night market — 1800
  - Chao Phraya dinner cruise — 6500
  - Tuk-tuk street food tour — 4200

---

## Seed scripts

From `backend/`:

```bash
# Direct DB (requires real DATABASE_URL — not Vercel placeholder)
npm run seed:sample-thailand

# Production / any API via admin login (preferred when DB URL is unavailable locally)
ADMIN_USERNAME=sagar ADMIN_PASSWORD='sagar@123' npm run seed:sample-thailand:api
```

**Scripts:**

- `backend/scripts/seed-sample-thailand.mjs`
- `backend/scripts/seed-sample-thailand-via-api.mjs`

### Known env pitfalls

1. **`vercel env pull`** can write `"[SENSITIVE]"` for `DATABASE_URL` → Postgres **`ENOTFOUND`** / invalid URL. Use a real connection string or API seed instead.
2. **`.env.local` placeholders** can override CLI `ADMIN_USERNAME` / `ADMIN_PASSWORD` → admin login fails. Seed via API script was fixed to prefer explicit CLI creds; still verify env when debugging.

---

## Frontend types & API client

- `frontend/src/lib/api.ts` — `packagePrice`, `priceCurrency`, activity `price`
- `frontend/src/lib/adminApi.ts` — admin catalog `packagePrice`
- `frontend/src/lib/itineraryMeta.js` (or `.ts` in frontend) — inclusion/meal labels, `supportsInclusion`, etc.

---

## Errors already resolved (don’t re-debug blindly)

| Symptom | Cause | Fix |
|---------|--------|-----|
| `ENOTFOUND base` on seed | Fake `DATABASE_URL` | Real URL or `seed:sample-thailand:api` |
| Seed admin login failed | `[SENSITIVE]` in `.env.local` | CLI creds + script env order |
| Itinerary UI squeezed | Grid/min-width | `ItineraryDetailView` layout fix |

---

## Optional follow-ups (not required for core pricing)

- Show **`estimatedTotal`** on admin leads/bookings list/detail if not done yet
- Re-run API seed after JSON changes, then **`npm run deploy`**
- Extend sample prices on library seed items to match template

---

## Quick file index

```
frontend/src/lib/pricing.ts
frontend/src/components/booking/ItineraryPriceSummary.tsx
frontend/src/components/booking/ItineraryDetailView.tsx
frontend/src/components/booking/BookingWizard.tsx
frontend/src/components/admin/ItineraryDayEditor.tsx
frontend/src/app/admin/library/page.tsx
frontend/src/app/admin/packages/[editKey]/page.tsx
backend/data/catalog.json
backend/data/itinerary-templates.json
backend/scripts/seed-sample-thailand-via-api.mjs
docs/DEPLOYMENT.md
docs/VERCEL.md
```

---

## Agent transcript (prior conversation)

Full JSONL (includes tool history):  
`/Users/sagarbhatnagar/.cursor/projects/Users-sagarbhatnagar-Documents-udaymitra-repo/agent-transcripts/a40517a5-90ac-4b26-bde6-c6b412bbbf07/a40517a5-90ac-4b26-bde6-c6b412bbbf07.jsonl`

Search that file for filenames (`ItineraryDayEditor`, `seed-sample-thailand`, etc.) before reading end-to-end.

---

*Last updated: pricing + library admin price column + Thailand sample prices in JSON (Oct 2026).*

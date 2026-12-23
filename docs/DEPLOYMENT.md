# Ternigo — deployment context (canonical)

**Purpose:** Single reference for humans and coding agents (new Cursor sessions).  
**Repo path:** `~/Documents/terningo` (folder name `terningo`; product brand **Ternigo**).  
**Do not commit secrets.** Connection strings and passwords live only in Vercel / Neon dashboards and local `.env` (gitignored).

**Current prod deploy + health + CRM test snapshot:** [PROD_STATUS.md](./PROD_STATUS.md) (update after each release or test pass).

---

## Architecture (current — production)

| Layer | Technology | Notes |
| --- | --- | --- |
| Website | **Vercel** — project `ternigo-web`, root `frontend/` | Next.js 14 |
| API | **Vercel** — project `ternigo-api`, root `backend/` | Express on serverless via `api/index.js` |
| Database | **Neon** Postgres | `DATABASE_URL` on API project only |
| Git | **Optional** | Deploys done via **Vercel CLI** from local machine (no GitHub required) |

**Deferred:** AWS (RDS + App Runner + Amplify) — CDK in `infra/`, guide in [AWS.md](./AWS.md). Not used for production yet.

---

## Vercel account & team

| Item | Value |
| --- | --- |
| CLI user (example) | `ranjan-5719` |
| Team / scope | **`ternigo`** (use `--scope ternigo` on CLI) |
| Dashboard | [vercel.com/ternigo](https://vercel.com/ternigo) |

Always pass `--scope ternigo` when linking or deploying from CLI if the default team is wrong.

---

## Live URLs (staging)

Separate Vercel projects (no Pro plan required). Config: `config/vercel-staging.json`.

| App | Production alias (staging project) |
| --- | --- |
| **Frontend** | https://ternigo-web-staging.vercel.app |
| **API** | https://ternigo-api-staging.vercel.app |

**Health check:** `GET https://ternigo-api-staging.vercel.app/health`

| Vercel project | Project ID |
| --- | --- |
| `ternigo-api-staging` | `prj_fhilYUhijyhX5E7CKW9P5RPxTPAY` |
| `ternigo-web-staging` | `prj_aAfiZ5goN9WNyqZfZk20zWpy8UMq` |

Deploy from repo root (after env is configured):

```bash
cp backend/staging.env.example backend/.env.staging   # set Neon staging DATABASE_URL + AWS
bash scripts/setup-staging-vercel-env.sh
bash scripts/deploy-staging.sh
# or: npm run staging:env && npm run deploy:staging
```

**Neon:** Create branch **`staging`** in the Ternigo Neon project (do not point staging at the production branch). Use that branch’s pooled URL as `DATABASE_URL` in `backend/.env.staging`.

**S3:** Prefer bucket `ternigo-media-staging` (create in AWS before relying on admin uploads).

Local `backend/.vercel` / `frontend/.vercel` stay linked to **production** projects; staging deploys pass `--project ternigo-*-staging`.

**Deployment protection:** Staging projects may ship with **Vercel Authentication** enabled (team-only). That is fine for pre-prod; use `vercel curl` or disable protection under **Settings → Deployment Protection** if you need a public staging URL.

**404 `NOT_FOUND` on staging web:** Ensure `frontend/vercel.json` sets `"framework": "nextjs"` (the `ternigo-web-staging` project was created as Framework **Other**). Redeploy: `cd frontend && npx vercel deploy --prod --yes --scope ternigo --project ternigo-web-staging`. In the Vercel dashboard, set **Root Directory** to `frontend` only if you connect Git; CLI deploys from `frontend/` already.

**`DATABASE_URL`:** Not set on first bootstrap — create Neon branch `staging`, add URL via `bash scripts/setup-staging-vercel-env.sh`, then redeploy API.

---

## Live URLs (production)

| App | Production alias |
| --- | --- |
| **Frontend** | https://ternigo-web.vercel.app |
| **API** | https://ternigo-api-one.vercel.app |

**Health check:** `GET https://ternigo-api-one.vercel.app/health`  
Expected when DB is configured: `{"ok":true,"service":"ternigo-api","database":"connected"}`

After a prod API deploy, some edge PoPs may briefly return `404` / `DEPLOYMENT_NOT_FOUND` until the production alias propagates. Prefer **`npm run deploy:wait`** (waits for Ready + re-aliases) over `npm run deploy` (`--no-wait`). Verify with:

```bash
cd backend && npm run smoke:crm:api
```

(Uses `NODE_OPTIONS=--dns-result-order=ipv4first`; plain `curl` can report 404 while smoke passes.)

**Inspectors (examples):**

- API: `vercel.com/ternigo/ternigo-api`
- Web: `vercel.com/ternigo/ternigo-web`

Local `.vercel/project.json` files (gitignored) link folders to Vercel:

- `backend/.vercel` → `ternigo-api` (`prj_Tco5eeauP1oK1w81BLS73Z3RmEMA`)
- `frontend/.vercel` → `ternigo-web` (`prj_i0OX9rIXN6ndsHHcdis7U6HNhl0O`)

---

## Environment variables

### `ternigo-api` (backend) — Production

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** Postgres connection string (`?sslmode=require`) |
| `CORS_ORIGIN` | Comma-separated allowed origins, e.g. `https://ternigo-web.vercel.app,http://localhost:3000` |
| `NODE_ENV` | `production` |
| `ADMIN_USERNAME` | Admin login username |
| `ADMIN_PASSWORD` | Admin login password |
| `AWS_ACCESS_KEY_ID` | Ternigo IAM user for S3 uploads (when enabled) |
| `AWS_SECRET_ACCESS_KEY` | Paired secret (Vercel **Sensitive**) |
| `AWS_REGION` | e.g. `ap-south-1` |
| `AWS_S3_BUCKET` | e.g. `ternigo-media-prod` |

Admin uploads (packages, itinerary days, library) use `POST /api/admin/media/upload`; objects are stored under `ternigo-media/` in the bucket. Public API responses include signed image URLs.

Secrets are stored in Vercel; never paste real values into this doc or git.

**Sync AWS from local `backend/.env` to Vercel:**

```bash
npx vercel login
bash scripts/sync-aws-vercel-env.sh
```

### `ternigo-web` (frontend) — Production

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | `https://ternigo-api-one.vercel.app` (no trailing slash) |
| `NEXT_PUBLIC_SITE_URL` | `https://www.ternigo.in` (canonical site origin; sitemap, robots, admin links) |
| `NEXT_PUBLIC_S3_HOST` | Optional; e.g. `ternigo-media-prod.s3.ap-south-1.amazonaws.com` when using S3/CDN |

---

## Neon (database)

| Item | Value |
| --- | --- |
| Neon project name | **Ternigo** |
| Branch | **production** |
| Region | AWS **US East 2 (Ohio)** |
| Default database | `neondb` |
| Table (auto-created) | `journey_inquiries` — created by `backend/src/db.js` `initDb()` on API startup |

**View leads:**

```sql
SELECT * FROM journey_inquiries ORDER BY created_at DESC;
```

Use Neon **SQL Editor** or **Connect** → pooled connection string for `DATABASE_URL`.

After rotating Neon password: update `DATABASE_URL` in Vercel → redeploy `ternigo-api`.

---

## How the API runs on Vercel

- `backend/vercel.json` — rewrites all routes to `/api`
- `backend/api/index.js` — exports Express app from `backend/src/app.js`
- `backend/src/index.js` — local dev only (`node src/index.js`)
- Without `DATABASE_URL` on Vercel, journey form **fails** (file fallback is local-only; see `journeyInquiries.js`)

---

## Deploy / redeploy (CLI, no GitHub)

Prerequisites: `npx vercel login`, team **ternigo**.

```bash
# API
cd ~/Documents/terningo/backend
npx vercel deploy --prod --yes --scope ternigo

# Frontend
cd ~/Documents/terningo/frontend
npx vercel deploy --prod --yes --scope ternigo
```

Root shortcuts (from repo root):

```bash
npm run deploy:api
npm run deploy:web
```

**Add or change env vars:**

```bash
cd backend   # or frontend
printf '%s' 'VALUE' | npx vercel env add VAR_NAME production --scope ternigo
npx vercel deploy --prod --yes --scope ternigo
```

**Pull env to local (optional):**

```bash
cd backend && npx vercel env pull --scope ternigo
```

---

## Deployment protection (important)

Vercel may enable **Deployment Protection** (Vercel Authentication) on Hobby/team projects. For a **public** marketing site and browser → API calls:

1. Each project → **Settings → Deployment Protection**
2. Disable protection for **Production** (or configure bypass rules)

Verify API with CLI when protection is on:

```bash
cd backend && npx vercel curl https://ternigo-api-one.vercel.app/health --scope ternigo
```

---

## Local development

```bash
docker compose up -d                    # optional local Postgres
cd backend && cp .env.example .env      # DATABASE_URL, CORS_ORIGIN
npm install && npm run dev              # :4000

cd frontend && cp .env.example .env.local
npm install && npm run dev              # :3000
```

Or from repo root: `npm install && npm run dev` (runs API + web).

---

## CORS checklist

## Admin dashboard

- **URL:** `https://<your-frontend-domain>/admin` (username + password from `ADMIN_USERNAME` / `ADMIN_PASSWORD`)
- **Leads:** trip-plan inquiries + booking requests (Postgres)
- **Packages / itineraries:** saved to Postgres table `site_config` when `DATABASE_URL` is set (required on Vercel)

When the frontend URL changes (custom domain, new alias):

1. Update `CORS_ORIGIN` on **ternigo-api**
2. Redeploy API
3. Ensure `NEXT_PUBLIC_API_URL` on **ternigo-web** matches API base URL
4. Redeploy frontend if env changed

---

## Related docs

| File | Contents |
| --- | --- |
| [VERCEL.md](./VERCEL.md) | Step-by-step Vercel + Neon (GitHub path included) |
| [AWS.md](./AWS.md) | Future migration: Amplify + App Runner + RDS |
| [NEON.md](./NEON.md) | Neon CLI, MCP, and Cursor agent skills for this repo |
| [../README.md](../README.md) | Project overview |

---

## Changelog (deployment milestones)

- **2026-10-09:** Staging Vercel projects `ternigo-api-staging` / `ternigo-web-staging`; aliases `ternigo-api-staging.vercel.app` / `ternigo-web-staging.vercel.app`. Scripts: `scripts/setup-staging-vercel-env.sh`, `scripts/deploy-staging.sh`.
- **2026-03-10:** Production on Vercel team `ternigo`; Neon `DATABASE_URL` on `ternigo-api`; aliases `ternigo-web.vercel.app` / `ternigo-api-one.vercel.app`.

_Update this section when URLs, team, or hosting change._

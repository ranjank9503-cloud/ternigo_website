# Ternigo Trips

Marketing site and API for personalised travel journeys — **Next.js**, **Node.js**, **PostgreSQL**.

## Layout

- `frontend` — Next.js landing page
- `backend` — Express API (journey inquiries → PostgreSQL)
- `infra` — AWS CDK (optional; RDS + App Runner + VPC)
- `amplify.yml` — Amplify Hosting build (optional AWS path)
- `docker-compose.yml` — local Postgres + API

## Local development

Requires Node.js **18.17+**.

```bash
docker compose up -d          # Postgres on :5432
cd backend && npm install && cp .env.example .env && npm run dev
cd ../frontend && npm install && cp .env.example .env.local && npm run dev
```

Or from the repo root (API + site, file fallback if no DB):

```bash
npm install
npm run dev
```

- Site: http://localhost:3000  
- API: http://localhost:4000/health  

## Production on Vercel (recommended for now)

**[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** — canonical deployment context (live URLs, env vars, Neon, CLI).  
**[docs/PROD_STATUS.md](docs/PROD_STATUS.md)** — **is prod deployed & healthy?** (API/web ages, smoke, CRM test counts, manual sheet).  
**[docs/SESSION_HANDOFF.md](docs/SESSION_HANDOFF.md)** — itinerary, pricing, sample Thailand, seed scripts (for new agent sessions).  
**[docs/VERCEL.md](docs/VERCEL.md)** — step-by-step setup guide.

| Component | Service |
| --- | --- |
| Website | Vercel (root: `frontend`) |
| API | Vercel (root: `backend`) |
| Database | Neon / hosted Postgres |

## AWS (later)

**[docs/AWS.md](docs/AWS.md)** — Amplify + App Runner + RDS when you are ready to migrate.

Do not commit AWS credentials or `.env` files with secrets.

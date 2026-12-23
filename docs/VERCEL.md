# Deploy Ternigo on Vercel

> **Live setup & agent context:** see **[DEPLOYMENT.md](./DEPLOYMENT.md)** (URLs, env vars, Neon, CLI, team scope).

Use **two Vercel projects** from the same repo (monorepo):

| Project | Root directory | Purpose |
| --- | --- | --- |
| **ternigo-api** | `backend` | Express API |
| **ternigo-web** | `frontend` | Next.js site |

Postgres is **not** on Vercel by default. For production leads, use a hosted Postgres URL (recommended: [Neon](https://neon.tech) free tier) as `DATABASE_URL` on the API project. You can migrate to AWS RDS later without changing the API code.

---

## 1. Push code to GitHub

Vercel deploys from Git. Push the `terningo` repo to GitHub if you have not already.

---

## 2. Deploy the API (`backend`)

1. [vercel.com/new](https://vercel.com/new) → Import the repository.
2. **Root Directory:** `backend`
3. Framework: **Other** (Vercel detects `vercel.json` + `api/index.js`).
4. **Environment variables** (Production):

   | Name | Value |
   | --- | --- |
   | `DATABASE_URL` | `postgresql://...` from Neon (or other Postgres). Use `?sslmode=require` if needed. |
   | `CORS_ORIGIN` | Your frontend URL(s), comma-separated, e.g. `https://ternigo-web.vercel.app,http://localhost:3000` |
   | `NODE_ENV` | `production` |

5. Deploy. Copy the production URL, e.g. `https://ternigo-api.vercel.app`.

**Verify:**

```bash
curl https://YOUR-API.vercel.app/health
# database should be "connected" when DATABASE_URL is set
```

### CLI (optional)

```bash
cd backend
npx vercel login
npx vercel          # preview
npx vercel --prod   # production
```

---

## 3. Deploy the frontend (`frontend`)

1. New Vercel project → same repo.
2. **Root Directory:** `frontend`
3. Framework: **Next.js** (auto).
4. **Environment variables** (Production):

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_API_URL` | API URL from step 2 (no trailing slash) |
   | `NEXT_PUBLIC_SITE_URL` | `https://www.ternigo.in` |

5. Deploy.

### CLI (optional)

```bash
cd frontend
npx vercel --prod
```

---

## 4. Wire CORS after the site is live

When you know the real frontend URL, update the **API** project:

`CORS_ORIGIN` = `https://your-frontend.vercel.app,http://localhost:3000`

Redeploy the API (or redeploy from the dashboard).

---

## 5. Test the journey form

Submit the form on the live site, then in Neon SQL editor:

```sql
SELECT * FROM journey_inquiries ORDER BY created_at DESC;
```

---

## Local development

Unchanged — see root [README.md](../README.md). Use `docker compose` + `DATABASE_URL` locally, or omit DB for file fallback in `backend/data/` (local only).

---

## Later: move to AWS

Keep the same env vars (`DATABASE_URL`, `CORS_ORIGIN`, `NEXT_PUBLIC_API_URL`). Point them at App Runner + RDS + Amplify when you run `infra` CDK — see [AWS.md](./AWS.md).

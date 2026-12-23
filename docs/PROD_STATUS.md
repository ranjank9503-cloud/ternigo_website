# Production status (living doc)

**Last verified:** 2026-12-23 (IST)  
**Canonical deploy reference:** [DEPLOYMENT.md](./DEPLOYMENT.md)  
**Repo:** `~/Documents/terningo`

This page answers: *Is prod deployed? Is it healthy? What about CRM tests?*

---

## Deploy summary

| Layer | Deployed? | Vercel project | Production alias | Latest prod deploy (CLI) | Status |
| --- | --- | --- | --- | --- | --- |
| **API** | Yes | `ternigo/ternigo-api` | https://terningo-api-one.vercel.app | ~**1 day** ago (`ternigo-6owvpu8nl-ternigo.vercel.app`) | ● **Ready** |
| **Web** | Yes | `ternigo/ternigo-web` | https://ternigo-web.vercel.app | ~**5 days** ago (`ternigo-jlp4a2lct-ternigo.vercel.app`) | ● **Ready** |
| **Customer site** | Yes (DNS) | Same as web | https://www.ternigo.in | Points at Vercel frontend | Live |
| **Database** | Yes | Neon **Ternigo** branch `production` | — | Managed in Neon | Required for CRM |
| **Staging** | Optional | `ternigo-api-staging` / `ternigo-web-staging` | See [DEPLOYMENT.md](./DEPLOYMENT.md) | On demand | Separate from prod |

**Note:** API was redeployed more recently than the web app. If you changed **only** backend or **only** frontend since the last paired release, versions may be temporarily skewed. Redeploy both when shipping a coordinated CRM release.

**Inspect in dashboard:** [ternigo-api](https://vercel.com/ternigo/ternigo-api) · [ternigo-web](https://vercel.com/ternigo/ternigo-web)

---

## Health checks (2026-12-23)

| Check | Result | How to re-run |
| --- | --- | --- |
| `GET /health` via plain `curl` to prod API alias | Often **404 `DEPLOYMENT_NOT_FOUND`** (edge/PoP flake) | Not reliable alone |
| **`npm run smoke:crm:api`** (backend) | **PASS** — health, catalog, admin login, CRM v1 phases 6–8 | `cd backend && NODE_OPTIONS=--dns-result-order=ipv4first npm run smoke:crm:api` |
| **`vercel curl`** to `/health` | Works when alias is wired (team auth if deployment protection on) | `cd backend && npx vercel curl -s https://terningo-api-one.vercel.app/health` |

Expected healthy body: `{"ok":true,"service":"ternigo-api","database":"connected"}`.

After deploy, prefer **`cd backend && npm run deploy:wait`** (or `vercel deploy --prod --yes --scope ternigo` **without** `--no-wait`) so the production alias catches up before you trust `curl`.

---

## CRM v1 — implementation vs prod testing

| Item | Status |
| --- | --- |
| CRM code on prod API | **Deployed** (handlers behind `/api/admin/crm/*`) |
| CRM UI on prod web | **Deployed** (routes under `/admin/crm/*` on www.ternigo.in) |
| Automated prod matrix (`docs/CRM_V1_PROD_TEST_RUN_UI.json`, run date **2026-12-21**) | **63 PASS · 7 PARTIAL · 49 SKIP · 1 FAIL** |
| Fail | **TC-108** — TE `scope=team` (post-deploy probe; expected 403) |
| Full automated “49 SKIP closure” (seed + `run-prod-skip-closure`) | **Not completed** — long runs aborted; use manual sheet for coverage |
| Prod E2E CRM users | `e2e_crm_te`, `e2e_crm_lqe`, `e2e_crm_tl` (password documented in test JSON; see manual README) |

**Manual testing (single sheet to follow):**

- Repo: [docs/CRM_V1_MANUAL_MASTER_SHEET.csv](./CRM_V1_MANUAL_MASTER_SHEET.csv) + [CRM_V1_MANUAL_MASTER_README.md](./CRM_V1_MANUAL_MASTER_README.md)
- Mac Documents: `~/Documents/Ternigo-CRM-Manual-Tests/CRM_V1_MANUAL_MASTER_SHEET.csv`

**Deeper CRM build status:** [CRM_V1_IMPLEMENTATION_STATUS.md](./CRM_V1_IMPLEMENTATION_STATUS.md)  
**Step-by-step UI guide:** [CRM_V1_MANUAL_TESTING.md](./CRM_V1_MANUAL_TESTING.md)

---

## Useful commands

```bash
# API production deploy (from backend/)
cd ~/Documents/terningo/backend
npm run deploy:wait    # recommended: wait for Ready + alias

# Frontend production deploy
cd ~/Documents/terningo/frontend
npx vercel deploy --prod --yes --scope ternigo

# Prod CRM API smoke
cd ~/Documents/terningo/backend
NODE_OPTIONS=--dns-result-order=ipv4first npm run smoke:crm:api
E2E_CRM_PASSWORD='…' NODE_OPTIONS=--dns-result-order=ipv4first npm run smoke:crm:api  # + TC-107/108

# Regenerate manual master sheet + copy to Documents
cd ~/Documents/terningo/backend
node scripts/generate-manual-journey-sheet.mjs
```

---

## What is *not* production

| Item | Notes |
| --- | --- |
| **AWS CDK / App Runner** | In repo; **not** current prod path ([AWS.md](./AWS.md)) |
| **Local-only JSON CRM data** | Legacy file mode; prod uses Neon when `DATABASE_URL` is set |
| **Uncommitted local git changes** | Not deployed until you run Vercel deploy from that tree |
| **CI GitHub deploy** | Optional; team uses **Vercel CLI** from local machine ([DEPLOYMENT.md](./DEPLOYMENT.md)) |

---

## Changelog (status doc)

| Date | Change |
| --- | --- |
| 2026-12-23 | Initial consolidated prod status; API smoke PASS; deploy ages from `vercel ls` |
| 2026-12-21 | Last CRM prod test matrix update in JSON/CSV |

When you deploy or complete a major test pass, update **Last verified**, deploy ages, and the CRM table above.
# Deploy Ternigo on AWS

This project uses:

| Layer | AWS service |
| --- | --- |
| Website (Next.js) | **Amplify Hosting** |
| API (Node/Express) | **App Runner** (Docker on ECR) |
| Database | **RDS PostgreSQL 16** |
| Secrets | **Secrets Manager** (RDS master user) |

Estimated monthly cost (ap-south-1, light traffic): roughly **$45–80** (RDS micro + NAT gateway + App Runner). The NAT gateway is the main fixed cost; remove it only if you redesign networking.

## Prerequisites

1. [AWS account](https://aws.amazon.com/)
2. [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) configured:

   ```bash
   aws configure
   aws sts get-caller-identity
   ```

3. [Docker Desktop](https://www.docker.com/products/docker-desktop/) (CDK builds the API image during deploy)
4. Node.js 18+ on your machine

## 1. Deploy infrastructure (API + database)

```bash
cd infra
npm install
npx cdk bootstrap   # once per account/region
```

Set the site URL(s) allowed to call the API (comma-separated). Use your Amplify URL after step 2, or localhost for testing:

```bash
npx cdk deploy -c corsOrigin="http://localhost:3000,https://main.XXXX.amplifyapp.com"
```

Note the outputs:

- **ApiServiceUrl** → backend base URL
- **DatabaseSecretArn** → RDS credentials (also wired into App Runner)

First deploy can take **15–25 minutes** (RDS + Docker build).

## 2. Host the frontend on Amplify

1. Push this repo to **GitHub** (or connect another Git provider).
2. Open [Amplify Console](https://console.aws.amazon.com/amplify/) → **Create new app** → Host web app.
3. Connect the repository and branch (`main`).
4. **Monorepo**: set **App root** to `frontend`.
5. Amplify should detect `amplify.yml` at the repo root.
6. Under **Environment variables**, add:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_API_URL` | `https://<ApiServiceUrl from CDK>` (no trailing slash) |

7. Deploy. When the app URL is live, update CORS if needed:

   ```bash
   cd infra
   npx cdk deploy -c corsOrigin="https://main.XXXX.amplifyapp.com,http://localhost:3000"
   ```

## 3. Verify

```bash
curl "https://YOUR_APP_RUNNER_URL/health"
# expect: {"ok":true,"service":"ternigo-api","database":"connected"}

curl "https://YOUR_APP_RUNNER_URL/api/catalog"
# destinations, inquiry options, travel styles, durations

curl -X POST "https://YOUR_APP_RUNNER_URL/api/journey-inquiries" \
  -H "Content-Type: application/json" \
  -d '{"destination":"Vietnam","travelStyle":"Couple / Honeymoon","duration":"5 - 7 Days"}'
```

Submit the form on the Amplify site; rows appear in RDS table `journey_inquiries`.

### Read leads from RDS (optional)

Use **RDS Query Editor** in the console, or connect with psql using the secret from **DatabaseSecretArn**:

```sql
SELECT * FROM journey_inquiries ORDER BY created_at DESC;
```

## Local development with Postgres

```bash
docker compose up -d
cd backend && cp .env.example .env && npm install && npm run dev
cd ../frontend && cp .env.example .env.local && npm run dev
```

## Redeploy API after code changes

```bash
cd infra && npx cdk deploy
```

App Runner is configured for auto-deploy when the ECR image changes (CDK rebuilds the image on deploy).

## Tear down

```bash
cd infra && npx cdk destroy
```

RDS is retained as a final snapshot when `removalPolicy: SNAPSHOT` applies.

## Security notes

- Do not commit `.env` files or AWS keys.
- Restrict `corsOrigin` to your real domains in production.
- Enable `deletionProtection` on RDS for production (change in `infra/lib/ternigo-stack.ts`).

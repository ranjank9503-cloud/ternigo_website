# Terningo

Next.js website and Node.js API, intended for AWS.

## Layout

- `frontend` — Next.js (App Router, TypeScript, Tailwind)
- `backend` — Express API

## Local setup

Requires Node.js 20.9 or newer (20.19+ recommended).

```bash
cd backend && npm install && cp .env.example .env
cd ../frontend && npm install && cp .env.example .env.local
```

Run both servers:

```bash
# terminal 1
cd backend && npm run dev

# terminal 2
cd frontend && npm run dev
```

- Website: http://localhost:3000
- API health: http://localhost:4000/health

## AWS (planned)

Typical split:

| Piece | AWS service |
| --- | --- |
| Next.js site | Amplify, or ECS/Fargate if you need Node SSR |
| Node API | ECS/Fargate or Elastic Beanstalk |
| Static assets | S3 + CloudFront |
| Secrets | Secrets Manager or SSM Parameter Store |
| Database (later) | RDS (PostgreSQL) |

Do not commit AWS keys. Use IAM roles in production.

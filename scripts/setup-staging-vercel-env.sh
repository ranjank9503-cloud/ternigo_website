#!/usr/bin/env bash
# Push staging env vars to ternigo-api-staging + ternigo-web-staging on Vercel.
#
# Prereq: npx vercel login  (team: ternigo)
# Neon: create a `staging` branch in the Ternigo Neon project, then set DATABASE_URL in
#       backend/.env.staging (see backend/staging.env.example).
#
# Usage:
#   bash scripts/setup-staging-vercel-env.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=scripts/vercel-staging-common.sh
source "$ROOT/scripts/vercel-staging-common.sh"

if ! npx vercel whoami --scope "$SCOPE" >/dev/null 2>&1; then
  echo "Not logged in. Run: npx vercel login"
  exit 1
fi

ENV_FILE="$ROOT/backend/.env.staging"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE"
  echo "Copy backend/staging.env.example → backend/.env.staging and set DATABASE_URL (Neon staging branch)."
  exit 1
fi

set -a
# shellcheck disable=SC1090
# Quote DATABASE_URL in .env.staging if it contains ? or & (e.g. sslmode=require).
source "$ENV_FILE"
set +a

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "Set DATABASE_URL in backend/.env.staging (Neon staging branch pooled URL)."
  exit 1
fi

# Copy to script-local names (sourced .env may use special chars in passwords).
STAGING_CORS_ORIGIN="${CORS_ORIGIN:-$STAGING_WEB_URL,http://localhost:3000,http://127.0.0.1:3000}"
STAGING_NODE_ENV="${NODE_ENV:-production}"
STAGING_ADMIN_USER="${ADMIN_USERNAME:-sagar}"
STAGING_ADMIN_PASS="${ADMIN_PASSWORD:-sagar@123}"
STAGING_AWS_BUCKET="${AWS_S3_BUCKET:-ternigo-media-staging}"

for var in AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_REGION; do
  if [[ -z "${!var:-}" ]]; then
    echo "Set $var in backend/.env.staging (or reuse keys from backend/.env)."
    exit 1
  fi
done

echo "=== ternigo-api-staging ==="
vercel_staging_upsert_env "$API_PROJECT" DATABASE_URL "$DATABASE_URL"
vercel_staging_upsert_env "$API_PROJECT" CORS_ORIGIN "$STAGING_CORS_ORIGIN"
vercel_staging_upsert_env "$API_PROJECT" NODE_ENV "$STAGING_NODE_ENV"
vercel_staging_upsert_env "$API_PROJECT" ADMIN_USERNAME "$STAGING_ADMIN_USER"
vercel_staging_upsert_env "$API_PROJECT" ADMIN_PASSWORD "$STAGING_ADMIN_PASS"
vercel_staging_upsert_env "$API_PROJECT" AWS_ACCESS_KEY_ID "$AWS_ACCESS_KEY_ID"
vercel_staging_upsert_env "$API_PROJECT" AWS_SECRET_ACCESS_KEY "$AWS_SECRET_ACCESS_KEY"
vercel_staging_upsert_env "$API_PROJECT" AWS_REGION "$AWS_REGION"
vercel_staging_upsert_env "$API_PROJECT" AWS_S3_BUCKET "$STAGING_AWS_BUCKET"

if [[ -n "${ADMIN_SECRET:-}" ]]; then
  vercel_staging_upsert_env "$API_PROJECT" ADMIN_SECRET "$ADMIN_SECRET"
fi

vercel_staging_upsert_env "$API_PROJECT" PLANNER_MODE "${PLANNER_MODE:-ai}"

if [[ -n "${GROQ_API_KEY:-}" ]]; then
  vercel_staging_upsert_env "$API_PROJECT" GROQ_API_KEY "$GROQ_API_KEY"
  vercel_staging_upsert_env "$API_PROJECT" PLANNER_LLM_ENABLED "${PLANNER_LLM_ENABLED:-true}"
  if [[ -n "${PLANNER_LLM_MODEL:-}" ]]; then
    vercel_staging_upsert_env "$API_PROJECT" PLANNER_LLM_MODEL "$PLANNER_LLM_MODEL"
  fi
else
  echo "Warning: GROQ_API_KEY not set in backend/.env.staging — AI planner will use rules/keyword fallback until you add it."
fi

if [[ -n "${OPENROUTER_API_KEY:-}" ]]; then
  vercel_staging_upsert_env "$API_PROJECT" OPENROUTER_API_KEY "$OPENROUTER_API_KEY"
  vercel_staging_upsert_env "$API_PROJECT" OPENROUTER_MODEL "${OPENROUTER_MODEL:-z-ai/glm-5.3-flash}"
  vercel_staging_upsert_env "$API_PROJECT" ITINERARY_IMPORT_LLM_ENABLED "${ITINERARY_IMPORT_LLM_ENABLED:-true}"
fi

echo ""
echo "=== ternigo-web-staging ==="
vercel_staging_upsert_env "$WEB_PROJECT" NEXT_PUBLIC_API_URL "$STAGING_API_URL"
vercel_staging_upsert_env "$WEB_PROJECT" NEXT_PUBLIC_SITE_URL "$STAGING_WEB_URL"
if [[ -n "${NEXT_PUBLIC_S3_HOST:-}" ]]; then
  vercel_staging_upsert_env "$WEB_PROJECT" NEXT_PUBLIC_S3_HOST "$NEXT_PUBLIC_S3_HOST"
elif [[ -n "$STAGING_AWS_BUCKET" && -n "${AWS_REGION:-}" ]]; then
  vercel_staging_upsert_env "$WEB_PROJECT" NEXT_PUBLIC_S3_HOST "${STAGING_AWS_BUCKET}.s3.${AWS_REGION}.amazonaws.com"
fi

echo ""
echo "Staging env updated."
echo "  API:  $STAGING_API_URL"
echo "  Web:  $STAGING_WEB_URL"
echo "Next: bash scripts/deploy-staging.sh"

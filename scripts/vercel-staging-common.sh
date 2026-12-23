#!/usr/bin/env bash
# Shared Vercel staging project names (separate projects from production).
set -euo pipefail

SCOPE="ternigo"
API_PROJECT="ternigo-api-staging"
WEB_PROJECT="ternigo-web-staging"
STAGING_API_URL="https://ternigo-api-staging.vercel.app"
STAGING_WEB_URL="https://ternigo-web-staging.vercel.app"

vercel_staging_upsert_env() {
  local project="$1"
  local name="$2"
  local value="$3"
  npx vercel env rm "$name" production --scope "$SCOPE" --project "$project" -y >/dev/null 2>&1 || true
  printf '%s' "$value" | npx vercel env add "$name" production --scope "$SCOPE" --project "$project"
}

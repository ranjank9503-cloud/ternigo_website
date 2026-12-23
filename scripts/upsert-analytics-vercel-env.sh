#!/usr/bin/env bash
# Set Google Analytics env on ternigo-web (production).
set -euo pipefail

SCOPE="ternigo"
WEB_PROJECT="ternigo-web"
GA_ID="${NEXT_PUBLIC_GA_MEASUREMENT_ID:-G-94K8E5ZNEH}"

upsert_env() {
  local project="$1"
  local name="$2"
  local value="$3"
  npx vercel env rm "$name" production --scope "$SCOPE" --project "$project" -y >/dev/null 2>&1 || true
  printf '%s' "$value" | npx vercel env add "$name" production --scope "$SCOPE" --project "$project"
}

echo "=== $WEB_PROJECT (production) ==="
upsert_env "$WEB_PROJECT" NEXT_PUBLIC_GA_MEASUREMENT_ID "$GA_ID"
echo "Done. Redeploy frontend: cd frontend && npx vercel deploy --prod --yes --scope $SCOPE --project $WEB_PROJECT"
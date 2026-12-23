#!/usr/bin/env bash
# Push OpenRouter PDF-import env vars to ternigo-api + ternigo-api-staging (production).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SCOPE="ternigo"
ENV_FILE="${ENV_FILE:-$ROOT/backend/.env}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE — set OPENROUTER_API_KEY there first."
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

if [[ -z "${OPENROUTER_API_KEY:-}" ]]; then
  echo "OPENROUTER_API_KEY is empty in $ENV_FILE"
  exit 1
fi

MODEL="${OPENROUTER_MODEL:-z-ai/glm-5.3-flash}"
ENABLED="${ITINERARY_IMPORT_LLM_ENABLED:-true}"

vercel_upsert_env() {
  local project="$1"
  local name="$2"
  local value="$3"
  npx vercel env rm "$name" production --scope "$SCOPE" --project "$project" -y >/dev/null 2>&1 || true
  printf '%s' "$value" | npx vercel env add "$name" production --scope "$SCOPE" --project "$project"
}

for PROJECT in ternigo-api ternigo-api-staging; do
  echo "=== $PROJECT (production) ==="
  vercel_upsert_env "$PROJECT" OPENROUTER_API_KEY "$OPENROUTER_API_KEY"
  vercel_upsert_env "$PROJECT" OPENROUTER_MODEL "$MODEL"
  vercel_upsert_env "$PROJECT" ITINERARY_IMPORT_LLM_ENABLED "$ENABLED"
done

echo "Done. Redeploy API for changes to apply: cd backend && npx vercel --prod --scope ternigo"
#!/usr/bin/env bash
# Push AWS_* from backend/.env to Vercel project ternigo-api (team: ternigo), then redeploy.
# Prereq: npx vercel login   (must have access to team ternigo)
set -euo pipefail

SCOPE="ternigo"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="$ROOT/backend/.env"

if ! npx vercel whoami --scope "$SCOPE" >/dev/null 2>&1; then
  echo "Not logged in to team ternigo. Run:  npx vercel login"
  exit 1
fi

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE — copy backend/.env.example and set AWS_* values."
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

for var in AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_REGION AWS_S3_BUCKET; do
  if [[ -z "${!var:-}" ]]; then
    echo "Set $var in backend/.env first."
    exit 1
  fi
done

cd "$ROOT/backend"

echo "Updating AWS env on ternigo-api (production)…"
for var in AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_REGION AWS_S3_BUCKET; do
  npx vercel env rm "$var" production --scope "$SCOPE" -y 2>/dev/null || true
  printf '%s' "${!var}" | npx vercel env add "$var" production --scope "$SCOPE"
done

echo "Redeploying ternigo-api…"
npx vercel deploy --prod --yes --scope "$SCOPE"

echo "Done. API: https://ternigo-api-one.vercel.app/health"

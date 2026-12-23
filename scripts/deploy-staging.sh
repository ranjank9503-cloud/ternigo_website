#!/usr/bin/env bash
# Deploy ternigo-api-staging + ternigo-web-staging (separate Vercel projects).
# Prereq: npx vercel login, scripts/setup-staging-vercel-env.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=scripts/vercel-staging-common.sh
source "$ROOT/scripts/vercel-staging-common.sh"

if ! npx vercel whoami --scope "$SCOPE" >/dev/null 2>&1; then
  echo "Not logged in. Run: npx vercel login"
  exit 1
fi

echo "=== $API_PROJECT ==="
cd "$ROOT/backend"
npx vercel deploy --prod --yes --scope "$SCOPE" --project "$API_PROJECT"

echo ""
echo "=== $WEB_PROJECT ==="
cd "$ROOT/frontend"
npx vercel deploy --prod --yes --scope "$SCOPE" --project "$WEB_PROJECT"

echo ""
echo "Done."
echo "  Site:  $STAGING_WEB_URL/admin"
echo "  API:   $STAGING_API_URL/health"

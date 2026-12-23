#!/usr/bin/env bash
# Deploy ternigo-api + ternigo-web to Vercel production.
# Prereq: npx vercel login  (team: ternigo)
set -euo pipefail

SCOPE="ternigo"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

if ! npx vercel whoami --scope "$SCOPE" >/dev/null 2>&1; then
  echo "Not logged in. Run: npx vercel login"
  exit 1
fi

echo "=== ternigo-api (backend) ==="
cd "$ROOT/backend"

ADMIN_USER="${ADMIN_USERNAME:-sagar}"
ADMIN_PASS="${ADMIN_PASSWORD:-sagar@123}"

echo "Setting ADMIN_USERNAME / ADMIN_PASSWORD on production…"
npx vercel env rm ADMIN_USERNAME production --scope "$SCOPE" -y 2>/dev/null || true
printf '%s' "$ADMIN_USER" | npx vercel env add ADMIN_USERNAME production --scope "$SCOPE"
npx vercel env rm ADMIN_PASSWORD production --scope "$SCOPE" -y 2>/dev/null || true
printf '%s' "$ADMIN_PASS" | npx vercel env add ADMIN_PASSWORD production --scope "$SCOPE"

echo "Deploying API…"
export NODE_OPTIONS="${NODE_OPTIONS:---dns-result-order=ipv4first}"
npx vercel deploy --prod --yes --scope "$SCOPE"

echo ""
echo "=== ternigo-web (frontend) ==="
cd "$ROOT/frontend"

SITE_URL="${NEXT_PUBLIC_SITE_URL:-https://www.ternigo.in}"
echo "Setting NEXT_PUBLIC_SITE_URL on production…"
npx vercel env rm NEXT_PUBLIC_SITE_URL production --scope "$SCOPE" --project ternigo-web -y 2>/dev/null || true
printf '%s' "$SITE_URL" | npx vercel env add NEXT_PUBLIC_SITE_URL production --scope "$SCOPE" --project ternigo-web

echo "Deploying website (includes /admin)…"
npx vercel deploy --prod --yes --scope "$SCOPE"

echo ""
echo "Verifying API…"
cd "$ROOT/backend"
npm run smoke:crm:api || {
  echo "API smoke failed (prod edge can flake right after deploy). Retry: cd backend && npm run smoke:crm:api"
  exit 1
}

echo ""
echo "Done."
echo "  Site:  https://www.ternigo.in/admin"
echo "  API:   https://terningo-api-one.vercel.app/health"
echo ""
echo "If admin login fails, set CORS_ORIGIN on ternigo-api to include:"
echo "  https://ternigo.in,https://www.ternigo.in"

#!/usr/bin/env bash
# Set ADMIN_SECRET on Vercel (ternigo-api) and redeploy production.
# Prereq: npx vercel login   (once, in your terminal)
set -euo pipefail

SCOPE="ternigo"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SECRET_FILE="$ROOT/.admin-secret"

if [[ -z "${ADMIN_SECRET:-}" ]]; then
  if [[ -f "$SECRET_FILE" ]]; then
    ADMIN_SECRET="$(tr -d '[:space:]' < "$SECRET_FILE")"
  else
    ADMIN_SECRET="$(openssl rand -hex 32)"
    printf '%s\n' "$ADMIN_SECRET" > "$SECRET_FILE"
    chmod 600 "$SECRET_FILE"
  fi
fi

echo "→ ADMIN_SECRET for /admin login (also in $SECRET_FILE):"
echo "$ADMIN_SECRET"
echo ""

cd "$ROOT"

if ! npx vercel whoami --scope "$SCOPE" >/dev/null 2>&1; then
  echo "Not logged in. Run: npx vercel login"
  exit 1
fi

npx vercel env rm ADMIN_SECRET production --scope "$SCOPE" -y 2>/dev/null || true
printf '%s' "$ADMIN_SECRET" | npx vercel env add ADMIN_SECRET production --scope "$SCOPE"

echo "→ Deploying ternigo-api (production)…"
npx vercel deploy --prod --yes --scope "$SCOPE"

echo ""
echo "Done. Sign in at https://ternigo.in/admin with the secret above."
echo "If /admin is missing, deploy frontend too:"
echo "  cd ../frontend && npx vercel deploy --prod --yes --scope ternigo"

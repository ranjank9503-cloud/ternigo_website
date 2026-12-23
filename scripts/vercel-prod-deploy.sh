#!/usr/bin/env bash
# Production deploy via local Vercel CLI (see frontend/backend devDependencies).
# --no-wait: upload + queue build, then exit (avoids CLI hang/fetch failed while polling).
set -eo pipefail

export NODE_OPTIONS="${NODE_OPTIONS:---dns-result-order=ipv4first}"

vercel_args=(deploy --prod --yes --scope ternigo --no-wait)
if [[ -n "${VERCEL_PROJECT:-}" ]]; then
  vercel_args+=(--project "$VERCEL_PROJECT")
fi
vercel_args+=("$@")

max_attempts=3
attempt=1
while [[ "$attempt" -le "$max_attempts" ]]; do
  if vercel "${vercel_args[@]}"; then
    echo ""
    echo "Deployment queued. Watch build status in the Inspect URL above or on vercel.com."
    exit 0
  fi
  if [[ "$attempt" -eq "$max_attempts" ]]; then
    echo ""
    echo "Vercel deploy failed after ${max_attempts} attempts (often transient \"fetch failed\")."
    echo "Try: cd $(pwd) && npm run deploy:wait"
    echo "Or:  VERCEL_DEBUG=1 vercel deploy --prod --yes --scope ternigo"
    exit 1
  fi
  echo "Vercel CLI error (attempt ${attempt}/${max_attempts}), retrying in 8s…" >&2
  sleep 8
  attempt=$((attempt + 1))
done

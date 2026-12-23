#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/infra"

if ! command -v aws >/dev/null; then
  echo "Install and configure AWS CLI first: https://aws.amazon.com/cli/"
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Start Docker Desktop before deploying (CDK builds the API image)."
  exit 1
fi

npm install
npx cdk bootstrap 2>/dev/null || true

CORS="${CORS_ORIGIN:-http://localhost:3000}"
echo "Deploying with CORS_ORIGIN=$CORS"
npx cdk deploy -c "corsOrigin=$CORS" --require-approval broadening

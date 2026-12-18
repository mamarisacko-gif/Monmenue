#!/usr/bin/env bash
# Parcours de bout en bout (mobile + ordinateur) sur la version construite.
# Prérequis : Playwright et Chromium disponibles (npx playwright install chromium).
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
npx vite preview --port 4173 --strictPort >/dev/null 2>&1 &
PREVIEW=$!
trap 'kill $PREVIEW' EXIT
sleep 2
node tests/e2e/smoke.cjs
node tests/e2e/journey.cjs
node tests/e2e/admin.cjs

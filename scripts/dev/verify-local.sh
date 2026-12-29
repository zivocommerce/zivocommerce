#!/usr/bin/env bash
# Format + lint + typecheck + unit tests (local pre-merge check).
#
# Usage:
#   npm run check
#   bash scripts/dev/verify-local.sh

set -euo pipefail

cd "$(dirname "$0")/../.."

echo "🔧 Formatting code (Prettier)..."
npx prettier --write --log-level warn \
  "src/**/*.{ts,tsx,json}"

echo ""
echo "🔍 CSS @import targets..."
node scripts/dev/check-css-imports.mjs

echo ""
echo "🔍 ESLint..."
npm run lint

echo ""
echo "🔍 Type checking (frontend)..."
npx tsc --noEmit

echo ""
echo "🧪 Unit tests (Vitest)..."
npm test

echo ""
echo "✅ Local checks passed (format + css imports + lint + typecheck + test)."

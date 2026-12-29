#!/usr/bin/env bash
# Forward Stripe test webhooks to the local Gen 3 webhook handler.
# Requires Stripe CLI: https://stripe.com/docs/stripe-cli
#
# Usage:
#   npm run stripe:listen
#   STRIPE_FORWARD_TO=http://localhost:3001/api/gen3/payments/stripe/webhook npm run stripe:listen
#
# On start, CLI prints a webhook signing secret (whsec_...). Put it in Admin →
# Stripe settings as the test webhook secret (payment.stripe.test.webhook_secret).

set -euo pipefail

FORWARD_TO="${STRIPE_FORWARD_TO:-http://localhost:3000/api/gen3/payments/stripe/webhook}"

if ! command -v stripe >/dev/null 2>&1; then
  echo "Stripe CLI not found on PATH. Install it, then re-run." >&2
  exit 1
fi

echo "Forwarding Stripe webhooks → ${FORWARD_TO}"
echo "Copy the whsec_… secret into Admin Stripe test webhook secret when prompted."
echo

exec stripe listen --forward-to "${FORWARD_TO}"

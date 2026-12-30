# Take a payment and verify the order

Open **System → Payment Settings**. Checkout hides a provider until you enable it and supply the settings it needs. Start with [Mock](../../README.md#place-a-test-order) for a local walkthrough. For a provider test, use the same checkout with Stripe test mode or PayPal sandbox.

## Choose the store currency

Set **System → Currency & tax** before testing. Every shopper pays in the store currency. The app enforces minimum Stripe payments of USD 0.50, EUR 0.50 or HKD 4.00. Check that your Stripe account supports the selected currency.

Use the [saved order total](../reference/promotions.md#order-total-conceptually) when reconciling charges. The cart may show an extra tax estimate. This integration doesn't use Stripe Tax.

## Checkout return address

Set the website URL in Admin to the public HTTPS address shoppers use. Stripe and PayPal default to `/checkout` on that origin. Set `GEN3_CHECKOUT_RETURN_URL` only to override it with a full return URL. Stripe requires a return address. PayPal uses the same address for approval and cancellation when available. Register each webhook separately in the provider dashboard.

## Stripe

Run `npm run setup:secrets` and choose Stripe test or Stripe live. Enter the publishable key, secret key and webhook signing secret for the same mode. After deployment, check their status and enable that mode in Admin.

For local Embedded Checkout, start `npm run stripe:listen` with the Stripe CLI installed. Copy the signing secret from that listener into `STRIPE_TEST_WEBHOOK_SECRET`. Pay with `4242 4242 4242 4242` in test mode, then check the order in Admin.

## Stripe webhook

A shopper can close the browser after paying. The server learns about the payment through a webhook, so checking the return page alone won't tell you whether settlement worked.

1. Register `https://your-shop.example/api/gen3/payments/stripe/webhook` with your actual domain in Stripe.
2. Select `checkout.session.completed` and `checkout.session.async_payment_succeeded`.
3. Save that endpoint's signing secret for the active mode in `STRIPE_TEST_WEBHOOK_SECRET` or `STRIPE_LIVE_WEBHOOK_SECRET`. The local listener has its own secret.
4. If an order stays pending, check event delivery, the session's paid status and the server role's `amplifygen3:Connect` permission on the correct branch.

## PayPal

Choose `test` for sandbox or `live` for production. Run `npm run setup:secrets` and select the matching PayPal group. Enter the Client ID, Client Secret and webhook ID together. Enable the matching mode in Admin after deployment. Approve a purchase using the PayPal button, then check for a capture in PayPal. The shop requests capture through `/api/gen3/payments/paypal/checkout` after approval.

A shopper can close the browser after paying. Register `https://your-shop.example/api/gen3/payments/paypal/webhook` in PayPal, subscribe to `PAYMENT.CAPTURE.COMPLETED`, and save that webhook ID in `PAYPAL_TEST_WEBHOOK_ID` or `PAYPAL_LIVE_WEBHOOK_ID`. The route verifies the PayPal signature, re-reads the capture, and records the payment.

## Reconcile a payment

In **Orders → Order List**, match the provider reference, amount and currency. A successful capture moves the order from `PENDING_PAYMENT` to `PAID`. All three methods share the [payment recorder](../../src/lib/commerce/gen3Payments.server.ts). A repeated event shouldn't issue a second referral commission.

The browser can read the [public settings](../../src/config/paymentProviders.ts) needed to display checkout buttons. Keep provider secrets and webhook signing keys server-side.

## Refunds

[Review the return](running-the-admin.md#orders-and-fulfillment) in Admin. When a refund is due, issue it in Stripe or PayPal and record the result on the return. Neither approval nor receipt of a parcel sends money back.

Before opening the shop, complete the [launch checks](customization/05-payments-and-launch.md).

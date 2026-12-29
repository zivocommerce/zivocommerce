# Open the store to customers

## Rehearse in preview

Walk through a purchase as a new customer. Keep a second window open in Admin to check each result.

- Register, follow the [verification link](../../architecture/auth-mail.md) and try a password reset.
- Choose an item, apply a coupon and check the amount due. For physical goods, test an address you serve and one you don't.
- Pay using Stripe test mode or PayPal sandbox. Check the [provider record and order](../payments.md#reconcile-a-payment).
- Record a shipment. If you send [order email](../running-the-admin.md#order-notifications-and-unpaid-orders), check the outbox and the recipient's inbox.

## Switch to production

1. Review the [deployment target](../deployment.md) and worker schedules. Check the public domain in Site Settings, `NEXT_PUBLIC_SITE_URL` and checkout return links.
2. Look for leftover demo artwork, placeholder policies and untranslated text. Check the logo and links in email as well.
3. **Disable Mock.** Enable only the live providers you'll use. Supply live credentials and register the [Stripe webhook](../payments.md#stripe-webhook) on the production domain if applicable.
4. Confirm that staff can find the provider transaction and know [how to issue a refund](../payments.md#refunds).

Watch the first live order through payment, fulfillment and email delivery. Investigate any difference between the provider's charge and the order before processing more sales.

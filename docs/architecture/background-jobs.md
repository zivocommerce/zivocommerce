# What runs after checkout?

The [SAM stack](../../infra/jobs/template.yaml) gives each environment two scheduled Lambda functions. The order function handles deadlines and mail in sequence. The analytics function works on a completed business day. The [operations guide](../guide/background-jobs.md) covers commands and troubleshooting.

## What happens if a payment arrives during expiration?

The local scheduler and Lambda use the same [order runner](../../src/lib/jobs/orders.ts). The [candidate query](../../src/lib/commerce/gen3Expiration.server.ts) orders overdue purchases by deadline and ID. It reads 101 rows so it can report more work after attempting 100. Between requests the runner checks a 30-second budget. A request already underway may finish later.

The [expiry function](../../migrations/20261228170924_create_orders.sql) locks each order and checks it again. If payment won the race, the order stays paid. Only a transition to `EXPIRED` restores stock and triggers [coupon release](../../migrations/20261228170924_create_orders.sql). Payment confirmations arrive through the [payment routes](../../src/app/api/gen3/payments/).

## When does the worker contact SMTP?

After expiration, a [queue check](../../migrations/20261228170928_create_admin.sql) answers whether eligible mail exists. An empty queue saves a credentials lookup, DNS query and connection. When work exists, the [sender](../../src/lib/jobs/email.ts) verifies the transport before [claiming a message](../../migrations/20261228170928_create_admin.sql).

`SKIP LOCKED` lets another consumer move past a row in progress. Preferences can also change between the check and the claim. The sender uses the notification ID for the outbound entry and stops on an empty queue, an error, ten deliveries or the 30-second check between sends. See [delivery recovery](../guide/background-jobs.md#order-email) for uncertain outcomes.

Staff fetch incoming mail separately through [IMAP sync](../../src/app/api/admin/email/sync/route.ts). Reading the [unread count](../../src/hooks/useUnreadInboundEmails.ts) doesn't refresh the inbox.

## Which visits belong to yesterday?

The [analytics runner](../../src/lib/jobs/stats.ts) finds consecutive midnights in the store's time zone. [Lambda](../../src/lib/jobs/statsLambda.ts) uses the scheduled instant when available. The [manual route](../../src/app/api/gen3/jobs/aggregate-stats/route.ts) uses the current time.

[Database functions](../../migrations/20261228170928_create_admin.sql) return 500 events per page in timestamp and ID order. The worker holds the day in memory and groups events using the dashboard dimensions. An empty read preserves existing results. Publication checks the event count before replacing one date in a transaction. If the count changes, [replay the date](../guide/background-jobs.md#daily-analytics).

Neither worker purges historical analytics or audit records. The audit screen limits what it displays.

## Permissions and capacity

The [worker client](../../src/lib/jobs/client.ts) uses `fromEnv()`, temporary Lambda credentials and `AWS_REGION` for signing. Pin the endpoint and branch at deployment. Never accept replacements in an event.

Branch access through `amplifygen3:Connect` grants `service_role` privileges, bypassing row-level security. The [SMTP configuration function](../../migrations/20261228170928_create_admin.sql) returns host and username; the password comes from `SMTP_PASSWORD` on the order Lambda. The installer reads that value from the deploy environment and passes it as a no-echo stack parameter. Treat both bundles as trusted code and restrict updates and invocation. Auth mail uses a separate `AUTH_SMTP_PASSWORD` secret with `--scope BACKEND`.

A 30-day month with both schedules on has 4,320 order runs and 30 analytics runs before retries. Email shares the order invocation. Measure backend calls, duration, memory, payload size and logs separately.

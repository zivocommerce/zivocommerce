# Test the workers in preview

Use a dedicated preview branch, disposable orders and a test mailbox. Start with [both schedules disabled](../guide/background-jobs.md#deploy-or-upgrade-the-jobs-stack). Invoking the order function manually still runs expiration and email.

## Verify the target first

- Match the backend URL, account, region and branch ARN to preview. Check the [worker permissions](background-jobs.md#permissions-and-capacity) before handling any customer data.
- Confirm each Scheduler role can invoke only its assigned Lambda. Restrict trust to `scheduler.amazonaws.com` with source account and schedule group conditions. Scope log access and queue writes to each producer.
- Verify a known preview event succeeds and cross-branch access is denied. Anonymous and authenticated storefront roles should lack access to `has_pending_gen3_order_email`. A queue check must leave message states unchanged.
- If you can't verify isolation, leave scheduling off. Keep Connect scoped to the intended branch.

## Exercise the failure cases

| Test | Evidence to collect |
| --- | --- |
| Submit payment while two expiration runs overlap | One final state, one inventory adjustment at most and no duplicate coupon release. Flag late captures for review. |
| Prepare more than 100 overdue orders | A bounded first run, backlog reported and progress on later runs |
| Disable mail, empty the queue or remove SMTP settings | Expiration continues without a mail alarm. Check queued mail separately for each case. |
| Start two senders | Each notification has at most one claimant. |
| Reject SMTP, then simulate a timeout after acceptance | Compare outbox and provider logs. Confirm ambiguous messages stay out of automatic retries. |
| Fail expiration and mail together | Lambda receives the expiration failure. The mail log includes `ORDER_MAIL_FAILURE` and the alarm fires. Mail failure alone should leave expiration complete. |
| Replay a known day across a daylight-saving change | Counts match the source events, including the local midnight boundaries. |
| Interrupt a page read or add events during publication | Existing results survive an incomplete run. A replay restores the expected totals. |

## Verify the rollout

Check both Scheduler delivery queues and both Lambda execution queues. Verify log retention and where alarms are sent. Enable the intended schedules with flexible windows off. Redeploy the same settings and count the triggers again. Expect one per function and no external cron calling the same work.

Record the stack name, enabled flags, last successful runs and outstanding issues. For timing and retry behavior see [Scheduler time zones](https://docs.aws.amazon.com/scheduler/latest/UserGuide/schedule-types.html) and [Lambda asynchronous errors](https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-error-handling.html).

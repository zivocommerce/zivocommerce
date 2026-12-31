# Run and troubleshoot background jobs

## Run locally

Start the [local stack](getting-started.md#local-backend) with current migrations and dev dependencies installed. Open a second terminal in the project root. These commands write to the local database. They read the loopback address from `amplify.local.json` and use local SDK signing. Restart after a port change.

| Task | Command |
| --- | --- |
| Start both schedules until Ctrl+C | `npm run jobs:dev` |
| Expire due orders once | `npm run jobs:expire-orders` |
| Deliver up to ten messages to Mailpit | `npm run jobs:order-email` |
| Rebuild the last completed store day | `npm run jobs:aggregate-stats` |
| Replay a specific completed date | `npm run jobs:aggregate-stats -- YYYY-MM-DD` |

The scheduler runs orders immediately and every ten minutes thereafter. It skips overlapping runs in the same process. Analytics runs at 00:10 UTC.

For an integration test, stop other workers and choose a quiet Docker database without queued mail, imminent deadlines or visits on 2001-02-03. Run `npm run jobs:test-local`. It checks gateway mapping, expiration, a 501-event replay and, if a local user exists, a queue claim inside a rolled-back transaction. It removes database fixtures and leaves one synthetic email in Mailpit.

## Order email

In the cloud, a verified payment recorded as `APPLIED` schedules delivery of that order’s processing email after the HTTP response. The ten-minute worker handles other events and any eligible payment notices still queued. Both paths claim the same row. Once claimed, a message needs reconciliation before retrying. Check application runtime logs for immediate delivery and worker logs for scheduled delivery.

[Enable notifications in Admin](running-the-admin.md#order-notifications-and-unpaid-orders) for members and guests. Disabling delivery or deselecting an event permanently skips its queued messages. An already claimed message can still go out.

| Observation | What to do |
| --- | --- |
| `smtp-unconfigured` | Review the backlog before restoring SMTP or the public site URL. Eligible messages stay queued. |
| Local status says `SENT` | Open `local.mail_url` from `amplify.local.json`. The CLI consumes local queue entries and delivers to Mailpit. |
| `FAILED` after rejection | Check the SMTP response and correct the delivery problem. |
| `CLAIMED` with a missing or `PENDING` outbound record | Match the notification ID against provider logs. A timeout can follow acceptance. Reconcile before retrying to avoid duplicate email. |

## Daily analytics

Keep SAM `StoreTimezone` at UTC. The worker reads `site.timezone` from Site Settings on every run, defaulting to UTC. Changing it affects future reporting windows and displayed order times. Deadlines, stored instants and existing totals stay intact.

Check dates around a time zone change. Replay completed dates for late arrivals, missed runs or a source count change. A stopped local scheduler won't catch up on its own.

## Expiration contract

Read `expired`, `failed` and `hasMore` in the summary. Even a partial failure makes the one-shot command exit nonzero. If `hasMore` persists, look at the oldest due orders. Repeated failures can occupy a whole batch and delay everything behind it. See [order locking and batch limits](../architecture/background-jobs.md).

## Prepare AWS without deploying

Run these checks from the project root with AWS SAM CLI installed. Rebuild after every source change because Git ignores the bundles.

```sh
npm test
npx tsc -p tsconfig.jobs.json
npm run jobs:build
sam validate --lint --template-file infra/jobs/template.yaml
sam build --template-file infra/jobs/template.yaml
```

## Deploy or upgrade the jobs stack

The [full installer](deployment.md#configuration) handles both workers. Use [credential setup](deployment.md#configure-credentials) for SMTP changes. It updates both Amplify and the worker. For a manual SAM update, apply the backend migrations first, including `has_pending_gen3_order_email`. Use the existing stack name for that environment and verify the backend URL and branch ARN belong together in the same account and region.

The following example **disables both schedules**, including on an existing stack. Review the change set before confirming.

```sh
sam deploy --template-file .aws-sam/build/template.yaml \
  --stack-name "$JOBS_STACK" --resolve-s3 --capabilities CAPABILITY_IAM \
  --confirm-changeset --parameter-overrides \
  BackendUrl="$BACKEND_URL" BranchArn="$BRANCH_ARN" \
  ScheduleState=DISABLED StatsScheduleState=DISABLED
```

After [preview validation](../architecture/background-jobs-validation.md), repeat with `ScheduleState=ENABLED` for orders and `StatsScheduleState=ENABLED` for analytics as needed. The order resources retain the logical IDs `Expiration` and `ExpirationSchedule`. Disabling that schedule also stops expiration. Use Admin to turn off just mail.

## Manual HTTP calls

Keep external cron jobs off when Lambda handles the same work. Each POST under `/api/gen3/jobs/` requires its own server-side bearer secret.

| Route suffix | Secret |
| --- | --- |
| `expire-orders` | `GEN3_EXPIRE_ORDERS_JOB_SECRET` |
| `order-email` | `GEN3_ORDER_EMAIL_JOB_SECRET` |
| `aggregate-stats` | `GEN3_ANALYTICS_JOB_SECRET` |

The email route processes one message through configured SMTP even in development. Use the local CLI for Mailpit.

## Monitor failures

The order Lambda times out after 150 seconds. Expiration failures trigger Lambda retry handling. Mail errors log `ORDER_MAIL_FAILURE` for `OrderMailFailureAlarm` without forcing a repeat of expiration. Check Scheduler delivery failures separately from Lambda execution failures for both workers. Logs and queued failures remain for 14 days. Set up alarm recipients before launch.

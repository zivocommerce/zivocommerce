# Deploy ZivoCommerce to AWS

Use Node.js 22.12+, npm, [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) 2.43.0 or later (which includes `aws amplifygen3`) and [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html). Select credentials through `AWS_PROFILE` or the AWS credential chain. Run from the repository root. Cloud resources can incur charges.

## Inspect the target

```sh
npm ci
npm run deploy:preview -- --check
```

This reads preview state without deploying or running workers. If the app doesn't exist yet, the installer finishes its media checks after creating it. For a production inspection, use `npm run deploy:production -- --check`.

**The default is production in us-east-1.** Confirm the account, region, app, environment and schedules in the plan. Answering `y` authorizes the whole release, including SAM changes. Use `npm run deploy:preview` to target preview explicitly. An explicit `--env` takes precedence over the configured `environment`, which overrides the default for full releases, partial releases and checks.

| Goal | Command |
| --- | --- |
| Release a shared preview with separate media and workers | `npm run deploy:preview` |
| Publish the production app, migrations, media configuration and workers | `npm run deploy:production` |
| Run the full installer with the configured target | `npm run deploy` |
| Update media configuration and web deployment for an existing app | `npm run deploy:web` |
| Rebuild both functions for an existing READY backend | `npm run deploy:jobs` |
| Exercise CLI checks offline | `npm run test:deploy` |

## Configuration

Run `npm run deploy` to choose an app name. Press Enter to keep the default from [amplify.jsonc](../../amplify.jsonc). After you confirm the release, the installer saves the name and region in `zivocommerce.deploy.json` at the repository root. Existing files are never overwritten. The public repository ignores this file. After you fork, remove `/zivocommerce.deploy.json` from `.gitignore` and commit the file if GitHub Actions should use the same target.

Checks, partial releases, CI and `--yes` skip setup and use the project defaults when the file is absent. You can also create the file manually before running a check. Keep account, region and name consistent between machines to avoid selecting a different installation.

```json
{
  "name": "zivocommerce",
  "region": "us-east-1",
  "environment": "production",
  "environments": {
    "production": {},
    "preview": {}
  }
}
```

You can pin `accountId` as a twelve-digit string. Within each environment, `bucketName` selects a dedicated private bucket and `extraOrigins` lists HTTPS storefront origins for upload CORS. To attach a hostname you own, replace the production entry above with `"production": { "domain": "shop.example.com" }`. Amplify assigns the default `amplify.app` address automatically. The installer adds the custom HTTPS origin to S3 upload CORS and requests the domain after deployment. Amplify can update DNS automatically for matching Route 53 zones. Otherwise add the records shown by the CLI at your DNS provider. Use the verification command in the summary before switching traffic. Removing the setting does not detach an existing domain or remove old CORS rules. Review [existing bucket settings](../../infra/media/README.md) before adoption. Keep secrets out of this file.

A new production deployment enables both schedules. Preview starts with both off. Upgrades keep each schedule's current state unless you override it. For an imported shop, consider setting both flags to `false` before the first release. The order worker can expire orders, release stock and deliver queued email.

To enable both later, review outstanding orders and mail, put this setting inside `environments.production` and run `npm run deploy:jobs` targeting production.

```json
{ "jobs": { "orderSchedule": true, "statsSchedule": true } }
```

Check external cron separately. The installer compares stack parameters against Scheduler resources under the stack prefix. See [worker operations](background-jobs.md).

## Recovery and verification

Wait for the database branch to reach `READY`. In a private interactive terminal, enter `y` at the final reveal prompt or open the reported file under `.secrets/`. The value stays in terminal scrollback if revealed. CI, redirected output and `--yes` skip the prompt. Enter its value at `/setup` on the deployed shop. Keep that file private. Subsequent releases preserve the setup secret.

Test a [media upload and access controls](../../infra/media/README.md), check logs and alarm delivery, then verify a test order. A successful build alone doesn't confirm worker execution or mail delivery.

If the installer stops, inspect the bucket integration, CloudFront origin and access control, bucket policy and named SAM stack. Resolve mismatches or schedule drift before retrying. A partial release can leave resources in AWS, and CloudFormation rollback may need repair. Repeat the check and original command once the problem is fixed. Each full run starts another Amplify build. Avoid concurrent terminal and CI releases.

## GitHub Actions

1. Commit the [workflow](../../.github/workflows/deploy.yml). Protect the `production` environment and restrict deployment to `main`. Keep any second Amplify Git trigger for this environment off.
2. Create the [AWS OIDC role](https://docs.aws.amazon.com/amplify/latest/userguide/build-with-amplifygen3-github-actions.html) separately. Limit trust to audience `sts.amazonaws.com` and subject `repo:OWNER/REPO:environment:production`. Scope discovery and deployment permissions to the selected resources. Include Amplify Gen 3, media, SAM artifact storage, CloudFormation, IAM role creation and passing, Lambda, Scheduler, SQS, Logs and CloudWatch as needed.
3. Set repository variables `ZIVOCOMMERCE_ACCOUNT_ID` and `ZIVOCOMMERCE_DEPLOY_ROLE_ARN`. For first-time setup without a bootstrap variable, create `ZIVOCOMMERCE_SETUP_SECRET` in the production environment using 32 random bytes encoded as base64url. Save a private copy for `/setup` and remove the Actions secret once initialized.
4. Run **Deploy ZivoCommerce** on `main` in **check** mode. Choose **all**, **web** or **jobs** to publish. The workflow verifies the project and serializes releases.
5. For automatic full releases on pushes to `main` except documentation-only changes, set `ZIVOCOMMERCE_AUTO_DEPLOY=true`. Leave it disabled for manual releases.

For unattended terminal releases, set `ZIVOCOMMERCE_ACCOUNT_ID` to the expected account and pass `-- --yes`.

## Clear an entire installation

**This permanently deletes production and preview together. There is no undo or final snapshot.** For an ordinary update, use the release commands above.

Stop deployments and uploads. Use an interactive terminal with the original configuration and profile. CI and unattended approval are disabled.

1. Run `npm run deploy:clear` for a read-only inventory. Verify the account, region, environments, stack IDs, log groups, integrations, distributions, origin access controls and bucket names. Confirm no other service uses the buckets.
2. Review what will disappear. The app, databases, users, automated backups, worker stacks, queues, listed logs and media including versions and unfinished uploads are in scope. Shared SAM artifacts, external DNS, separately managed identities and local files remain. A new install may reuse a local setup secret.
3. Only when retiring the whole installation, run `npm run deploy:clear -- --apply`. Type the requested confirmation including every bucket.
4. Allow time for asynchronous backend and CloudFront deletion. Repeat the inventory after completion or interruption. Investigate IAM warnings and review remaining resources before retrying.

The inventory checks configured, standard and legacy bucket names. Review unexpected environments, shared integrations and detached buckets with unclear ownership manually. Before reinstalling, run `npm run deploy:check`.

## Configure credentials

After the first deployment, run the command from the repository root in an interactive terminal with AWS credentials. It uses the same app, region, environment and optional account check as the deploy command. The default target is production in us-east-1 unless overridden in `zivocommerce.deploy.json`. Check the displayed account, region and app before confirming.

```sh
npm run setup:secrets -- --check
npm run setup:secrets
npm run setup:secrets -- --env preview
```

- Choose `1,3` for Stripe test and PayPal sandbox, `5,6` for SMTP and IMAP, or `all` to review every group. You can also enter individual names such as `SMTP_PASSWORD` or `TURNSTILE_SITE_KEY,TURNSTILE_SECRET`. The AWS environment and payment mode are independent.
- Input is hidden. Press Enter at any credential prompt to keep its current value. The command only writes after confirmation. It deploys the current workspace once, including pending code and migrations. Cancelling before confirmation changes nothing.
- The status command lists stored Amplify values by name only. Admin shows effective configuration on the running deployment, including older database settings for public IDs and mail configuration until replaced. Secret values take precedence. Only the public payment identifiers and Turnstile site key are sent to checkout. Keep the provider switches, modes, IMAP switch and notification preferences in Admin.
- SMTP and sender changes also deploy the scheduled order worker with the same changed values via CloudFormation NoEcho parameters. Use a recent SAM CLI with file-based parameter overrides. The installer removes its private temporary parameter file after SAM finishes. The worker keeps omitted parameters on updates. When migrating an existing setup, enter the complete SMTP group once, including the password. IMAP shares the SMTP login. Registration and password reset emails use Amplify Auth separately.
- AWS writes are sequential. If a write or deployment fails, earlier writes may already be stored. Check status, then re-enter affected values and confirm a new deployment. Re-enter all changed mail fields if the worker update failed, since Amplify cannot export their values.
- For local development use the names in [the environment example](../../.env.example) in an ignored `.env.local` file. Running `npm run setup:admin-key` generates a new first-admin secret locally. Adding `-- --env preview` or `-- --env production` replaces the corresponding Amplify secret and requires a redeploy. See [First administrator](../../README.md#first-administrator-setup).

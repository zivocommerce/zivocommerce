<h1 align="center">ZivoCommerce</h1>

<p align="center">
  <strong>Run your storefront and admin dashboard in one Next.js app on AWS Amplify Gen 3.</strong><br>
  Sell physical and digital products, accept Stripe or PayPal payments, and track orders through delivery and returns.
</p>

<p align="center">
  Live demo · <a href="https://demo.zivocommerce.com/">demo.zivocommerce.com</a> ·
  <a href="https://zivo-commerce.amplify.app/">zivo-commerce.amplify.app</a>
</p>

<p align="center">
  <a href="#run-locally">Quick start</a> ·
  <a href="#place-a-test-order">Test checkout</a> ·
  <a href="#deploy-to-aws">Deploy to AWS</a> ·
  <a href="docs/guide/customization/README.md">Customize</a> ·
  <a href="docs/README.md">Documentation</a>
</p>

## Is it a fit for your store?

| Area                                                          | What you can do                                                                                                                  |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| [Catalog & delivery](docs/guide/running-the-admin.md#catalog) | Sell physical goods, digital downloads or products from external sellers. Split shipments or offer pickup.                       |
| [Languages](docs/reference/locales.md)                        | Start in English and offer Simplified Chinese, Japanese and Korean.                                                              |
| [Pricing](docs/reference/promotions.md)                       | Choose USD, EUR or HKD for the store. Set variant offers, spending thresholds and coupons.                                       |
| [Payments](docs/guide/payments.md)                            | Test with Mock or connect Stripe and PayPal. Payment methods start disabled. Issue refunds separately in the provider dashboard. |

> [!NOTE]
> The cart can estimate tax using a single store-wide rate. Checkout totals exclude this estimate. To calculate and collect tax by country or region, integrate a payment provider’s tax feature or a dedicated tax service into checkout.

## Run locally

**Prerequisites** · Node.js 22.12+, npm and [AWS CLI 2.43.0+](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) with `aws amplifygen3`. Check with `aws --version`. For official CLI installs at 2.36 or later, use `aws update` to upgrade.

Start Docker or Finch, then run these commands from the project root.

```sh
npm ci
npm run setup:admin-key
aws amplifygen3 local run
```

Save the secret from `npm run setup:admin-key` for the first administrator. The last command starts Next.js, PostgreSQL, authentication and the Data API.

> [!TIP]
> On your next visit, start Docker or Finch and run just `aws amplifygen3 local run`.

## Place a test order

A new shop has an empty catalog. You can try the entire checkout without sample data or payment credentials.

1. Visit [/setup](http://localhost:3000/setup) and enter your secret to create the first administrator.
2. In [Admin](http://localhost:3000/admin), open **Products → Add**. Publish a digital product with a priced variant and available stock. Digital orders skip shipping.
3. Turn on **Mock** in **System → Payment Settings**. It lets you mark an order paid without transferring money.
4. Find the product in the [shop](http://localhost:3000/), add it to your cart and confirm the Mock payment. Open **Orders → Order List** in Admin and look for the paid order.

Turn off **Mock** payments before opening the store to customers.

If your terminal shows a different port, use that address instead. See [local setup](docs/guide/getting-started.md) for customer registration, email and uploads.

## Deploy to AWS

Use Node.js 22.12+, npm and AWS CLI 2.43.0+ as above. Install the [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html) for scheduled jobs. Select credentials with `AWS_PROFILE` or the default AWS credential chain.

> [!NOTE]
> `npm run deploy` uses the configured target. The default is **production** in **us-east-1**. Both preview and production can incur AWS charges.

### Deploy a preview

From the repository root, verify the AWS account and inspect the deployment plan without changing cloud resources.

```sh
npm ci
aws sts get-caller-identity
npm run deploy:preview -- --check
```

If the target looks right, deploy the preview.

```sh
npm run deploy:preview
```

On the first interactive deployment, choose an app name. Review the account, region, environment and schedules before entering `y`. The installer saves the app name and region in `zivocommerce.deploy.json`. The plain `npm run deploy` command uses the configured target, defaulting to **production in us-east-1**.

### First administrator (`/setup`)

The first web deployment automatically sets `GEN3_SETUP_BOOTSTRAP_SECRET` as an Amplify secret if it is missing. Later deployments preserve it. No separate command is needed.

For an interactive installation, open the **Setup** URL and use the private file printed by the installer (`.secrets/<account>-<region>-<app>-<environment>.setup`). If you supplied `ZIVOCOMMERCE_SETUP_SECRET` instead, use that value. Once the first administrator is created, changing the secret does not reopen setup.

The `setup:admin-key` command **generates a new value** every time. To find the original, check the installation file first.

| Task | Command |
| --- | --- |
| Generate a local setup secret in `.env.local` | `npm run setup:admin-key` |
| Replace the preview setup secret | `npm run setup:admin-key -- --env preview` |
| Replace the production setup secret | `npm run setup:admin-key -- --env production` |

Before replacing a cloud secret, verify the AWS CLI account, region and Amplify app. Save the printed value privately and redeploy that environment. This command does not update the original `.setup` file.

### Publish to production

Review the production plan before confirming the release. New production deployments enable the order and statistics schedules by default. New previews leave both disabled.

```sh
npm run deploy:production -- --check
npm run deploy:production
```

### Configure credentials

After the first AWS deployment, choose the command for your target environment.

| Task | Command |
| --- | --- |
| Check configured secrets without making changes | `npm run setup:secrets -- --check` |
| Set secrets for the configured environment (production by default) | `npm run setup:secrets` |
| Set secrets for preview | `npm run setup:secrets -- --env preview` |

Select a group (for example, `5` for SMTP) or enter a variable name such as `SMTP_PASSWORD`. Verify the AWS account and environment before confirming. Confirmation saves the secrets and deploys the current workspace, including pending code and migrations. See [credential setup](docs/guide/deployment.md#configure-credentials).

For the first administrator, see [First administrator](#first-administrator-setup).

### Check deployment status

Run `npm run deploy:status` to check the configured environment and look up the **Website**, **Admin** and **Setup** URLs without redeploying. To select production explicitly, use `npm run deploy:status -- --env production`.

<details>
<summary><strong>Retry scheduled jobs after a successful website deployment</strong></summary>

If only the jobs step failed, fix the error and run the command for the same environment. This skips the website rebuild.

| Environment | Retry command                              |
| ----------- | ------------------------------------------ |
| Preview     | `npm run deploy:preview -- --only jobs`    |
| Production  | `npm run deploy:production -- --only jobs` |

</details>

See the [deployment guide](docs/guide/deployment.md) for custom domains, CI and recovery after a partial deployment.

## Work on the code

The UI uses React 19, Next.js 16, MUI and next-intl. Start with the [database migrations](migrations/) for order logic and the [worker overview](docs/architecture/background-jobs.md) for scheduled tasks.

```sh
npm run format:check
npm run verify
npm run test:deploy
npm run build
```

The first two commands cover formatting, lint, types and unit tests. The deployment tests simulate releases offline. The last command builds the web app. Read the [release guide](docs/guide/deployment.md) before publishing.

## License

ZivoCommerce is licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for third-party components.

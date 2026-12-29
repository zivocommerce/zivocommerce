# ZivoCommerce

Run a single online store on AWS Amplify Gen 3. ZivoCommerce puts the shop and its admin dashboard in one Next.js application. You can publish products, take payments through Stripe or PayPal, and follow an order from checkout through delivery or return.

[Documentation](docs/README.md) · [Store customization](docs/guide/customization/README.md) · [AWS deployment](docs/guide/deployment.md)

## Run locally

Install Node.js 22.12 or later, npm and [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) 2.43.0 or later, which includes `aws amplifygen3`. Check your version with `aws --version`. If you installed 2.36 or later with an official installer, you can upgrade with `aws update`. Start Docker or Finch, then run these commands in the project directory.

```sh
npm ci
npm run setup:secret
aws amplifygen3 local run
```

Save the secret printed by the second command. You'll need it once. The last command starts Next.js with a local PostgreSQL database, authentication and the Data API. Use that command alone when you come back.

## Place a test order

A new shop has an empty catalog. You can try the entire checkout without sample data or payment credentials.

1. Visit [/setup](http://localhost:3000/setup) and enter your secret to create the first administrator.
2. In [Admin](http://localhost:3000/admin), open **Products → Add**. Publish a digital product with a priced variant and available stock. Digital orders skip shipping.
3. Turn on **Mock** in **System → Payment Settings**. It lets you mark an order paid without transferring money.
4. Find the product in the [shop](http://localhost:3000/), add it to your cart and confirm the Mock payment. Open **Orders → Order List** in Admin and look for the paid order.

If your terminal shows a different port, use that address instead. See [local setup](docs/guide/getting-started.md) for customer registration, email and uploads.

## Is it a fit for your store?

- [Catalog and delivery](docs/guide/running-the-admin.md#catalog) support physical goods, digital items and links to external sellers. You can split shipments or offer pickup.
- [Languages](docs/reference/locales.md) include English, Simplified Chinese, Japanese and Korean. A fresh store opens in English.
- [Pricing](docs/reference/promotions.md) supports variant offers, spend thresholds and coupons. Choose one currency per store from USD, EUR and HKD. **The fixed tax estimate in the cart is excluded from checkout totals.**
- [Payments](docs/guide/payments.md) start disabled. Turn Mock off before opening to customers. Refunds require a separate action in the payment provider's dashboard.

## Work on the code

The UI uses React 19, Next.js 16, MUI and next-intl. Start with the [database migrations](migrations/) for order logic and the [worker overview](docs/architecture/background-jobs.md) for scheduled tasks.

```sh
npm run format:check
npm run verify
npm run test:deploy
npm run build
```

The first two commands cover formatting, lint, types and unit tests. The deployment tests simulate releases offline. The last command builds the web app. Read the [release guide](docs/guide/deployment.md) before publishing. The deploy command targets production by default.

## License

ZivoCommerce is licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for third-party components.

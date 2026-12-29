# ZivoCommerce documentation

For a first look, [run the shop and place a test order](../README.md#run-locally). If you already have a store, start with the task below.

## Set up a shop

- [Run locally](guide/getting-started.md) and check where test emails and uploads go.
- [Make the store your own](guide/customization/README.md) with your branding, products and translations.
- [Take payments](guide/payments.md) and confirm that the store received them.
- [Deploy to AWS](guide/deployment.md) from your terminal or GitHub Actions.

## Run the store

- [Admin handbook](guide/running-the-admin.md) covers products, delivery, returns and customer support.
- [Pricing rules](reference/promotions.md) explain which discounts win.
- [Languages](reference/locales.md) explains what happens when a translation is missing.
- [Account email](architecture/auth-mail.md) covers verification and password resets. For receipts and shipping updates, use [order email](guide/running-the-admin.md#order-notifications-and-unpaid-orders).

## Develop and operate

- [Style the storefront](reference/storefront-css.md) or [publish posts through the API](reference/blog-content-api.md).
- [Configure media storage](../infra/media/README.md) and check which files shoppers can access.
- [Run background jobs](guide/background-jobs.md), [review their permissions](architecture/background-jobs.md) or [test a release in preview](architecture/background-jobs-validation.md).

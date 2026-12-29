# Your first local store

## Local backend

Start with the [three commands in the README](../../README.md#run-locally). The local CLI applies the [SQL migrations](../../migrations/) and supplies Next.js with the backend URL and publishable key. Running `npm run dev` alone assumes you already have a backend.

## First administrator

The setup command saves `GEN3_SETUP_BOOTSTRAP_SECRET` in `.env.local`. If you missed the terminal output, look there. Running the command again replaces the secret, so restart the server if you regenerate it.

Open `/setup` on the address printed by Next.js. The first account gets administrator access immediately and skips email verification. Once that account exists, setup closes. Add other administrators through [Users](running-the-admin.md#users-and-access).

## Try the shop as a customer

Use a separate browser profile so you can keep Admin open. Register with an email address and open [Mailpit](http://localhost:8025) to verify it. Local verification and reset emails stay in that inbox. If it doesn't open, check the mail address with `aws amplifygen3 local status`.

Try the [sample order](../../README.md#place-a-test-order). For a physical product, set up [delivery](running-the-admin.md#delivery) first.

## Where did my data go?

| What you're looking for | Where to check |
| --- | --- |
| Product images | [Local media](../../infra/media/README.md#development) under `.gen3-media/` when the bucket and public media settings are empty |
| Order emails | [Order notifications](running-the-admin.md#order-notifications-and-unpaid-orders) start off and use their own SMTP settings |
| Unpaid orders that haven't expired | Start [the workers](background-jobs.md#run-locally) with `npm run jobs:dev` in another terminal |

## Use an existing development branch

Run `npm ci` and copy the branch's `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` into `.env.local`. See [.env.example](../../.env.example) for the variable names. Start `npm run dev` and use an origin that the branch trusts for sign-in. Edits now affect the remote store.

For a new hosted shop, follow the [deployment guide](deployment.md). The installer manages the deployed setup secret separately.

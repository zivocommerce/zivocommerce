# Verification emails, password resets and guest orders

A successful test from **Support → Email** only checks the store mailbox. To test account mail, register a new customer and request a password reset. Amplify Auth sends both messages. The [order worker](../guide/background-jobs.md) handles purchases separately.

## Preview and regenerate

With the local shop running, open `/api/gen3/auth-mail/preview?locale=cn&flow=verification`. Try `en`, `cn`, `jp` or `kr` and switch the flow to `resetPassword` for a reset. This development page uses an inactive link and returns 404 in production.

Edit [authTemplate.ts](../../src/lib/email/authTemplate.ts) for shared layout and translations. Keep `confirmationUrl` and `resetUrl` intact. Check which store will supply `site.name` and `site.names`. The generator reads `amplify.local.json` unless you provide both backend environment variables.

Run `npm run email:templates` after a name or template change. This replaces and validates eight files in [email-templates](../../email-templates/). Review their subjects and HTML before deployment. The hosted service keeps the deployed version until you publish again.

## Inspect HTML in Mailpit

Run `npm run email:preview -- en` after generating the files. Use `zh`, `ja` or `ko` for the other translations. Find two messages marked [Preview] at the mail address shown by `aws amplifygen3 local status`. Their links are inert. Normal local registration still uses the built-in templates.

## Enable branded emails

For a hosted store, set `env.<environment>.backend.auth` in [amplify.jsonc](../../amplify.jsonc). This replaces the root auth block for that environment. Carry over any extra settings you rely on. Use a verified sender and your TLS SMTP host. The built-in sender and other Auth screens use `appName`, which takes 3–64 printable ASCII characters excluding the colon.

```json
{
  "appName": "ZivoCommerce",
  "emailVerification": { "sendOnSignUp": true, "sendOnSignIn": false },
  "emailAndPassword": { "enabled": true, "requireEmailVerification": true },
  "platform": {
    "customEmail": {
      "smtp": {
        "host": "smtp.example.com",
        "port": 465,
        "username": "${env:SMTP_USERNAME}",
        "password": "${env:AUTH_SMTP_PASSWORD}",
        "from": "store@example.com"
      }
    }
  }
}
```

Set `STORE_ENV` to the deployment environment. Load the credentials privately, then save them in the backend scope.

```sh
printf %s "$SMTP_USERNAME" | aws amplifygen3 var set SMTP_USERNAME --secret --scope BACKEND --env "$STORE_ENV"
printf %s "$AUTH_SMTP_PASSWORD" | aws amplifygen3 var set AUTH_SMTP_PASSWORD --secret --scope BACKEND --env "$STORE_ENV"
aws amplifygen3 templates validate
```

[Deploy](../guide/deployment.md) the configuration and templates together. Follow both links on a trusted shop origin. If SMTP fails, Auth has no backup sender. See [Amplify auth email](https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-email.html).

## Limits and verification

Registration, explicit resends and password resets share the allowance on `/api/gen3/auth-mail`. Signing in with an unverified account opens the verification dialog. The shopper must request another link explicitly. Keep signup delivery enabled and automatic sign-in delivery disabled.

Guest orders have their own allowance. Only the server calls the guest checkout RPC. Deploy matching migrations and server code. To require Turnstile, configure a dedicated widget for your shop hosts, save the site key in **System → Human verification**, set `TURNSTILE_SECRET`, and enable it. Signed-in shoppers keep their usual checkout.

| Limit for each allowance | Per IP | Per recipient |
| --- | --- | --- |
| Rolling minute | 1 | 1 |
| Rolling hour | 10 | 5 |

Failed upstream attempts count. Later requests prune old hashed identifiers. Direct calls to Gen 3 Auth follow AWS limits.

Only let trusted proxies reach the origin. Verify how many append addresses to `X-Forwarded-For` and set `STOREFRONT_TRUSTED_PROXY_HOPS` accordingly, counting from the right. Avoid trusting addresses supplied by clients. Missing or invalid IPs share one allowance.

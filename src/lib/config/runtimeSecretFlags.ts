/** Client-safe names for runtime secret status. Values stay on the server. */

export const RUNTIME_SECRET_CONFIG_KEYS = {
  stripeTestPublishableKey: "payment.stripe.test.publishable_key",
  stripeLivePublishableKey: "payment.stripe.live.publishable_key",
  paypalTestClientId: "payment.paypal.test.client_id",
  paypalLiveClientId: "payment.paypal.live.client_id",
  turnstileSiteKey: "auth.turnstile.siteKey",
  smtpHost: "email.smtpHost",
  smtpPort: "email.smtpPort",
  smtpUsername: "email.smtpUsername",
  emailFromAddress: "email.fromAddress",
  emailFromName: "email.fromName",
  imapHost: "email.imap.host",
  imapPort: "email.imap.port",
  stripeTestSecretKey: "payment.stripe.test.secret_key",
  stripeTestWebhookSecret: "payment.stripe.test.webhook_secret",
  stripeLiveSecretKey: "payment.stripe.live.secret_key",
  stripeLiveWebhookSecret: "payment.stripe.live.webhook_secret",
  paypalTestClientSecret: "payment.paypal.test.client_secret",
  paypalLiveClientSecret: "payment.paypal.live.client_secret",
  paypalTestWebhookId: "payment.paypal.test.webhook_id",
  paypalLiveWebhookId: "payment.paypal.live.webhook_id",
  turnstileSecret: "auth.turnstile.secret",
  blogApiToken: "blog.apiToken",
  smtpPassword: "email.smtpPassword",
} as const;

export type RuntimeSecretName = keyof typeof RUNTIME_SECRET_CONFIG_KEYS;

export type RuntimeSecretFlags = Record<RuntimeSecretName, boolean>;

export async function fetchRuntimeSecretFlags(): Promise<RuntimeSecretFlags> {
  const response = await fetch("/api/admin/runtime-secrets");
  if (!response.ok) {
    throw new Error("Runtime secrets unavailable");
  }
  return (await response.json()) as RuntimeSecretFlags;
}

export function runtimeSecretsByConfigKey(
  flags: RuntimeSecretFlags,
): Record<string, boolean> {
  return Object.fromEntries(
    (Object.keys(RUNTIME_SECRET_CONFIG_KEYS) as RuntimeSecretName[]).map(
      (name) => [RUNTIME_SECRET_CONFIG_KEYS[name], flags[name]],
    ),
  );
}

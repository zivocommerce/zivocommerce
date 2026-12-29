/** Runtime secrets from Amplify Gen 3 / process.env. Never expose values to the browser. */

import type { RuntimeSecretName } from "@/lib/config/runtimeSecretFlags";

export type { RuntimeSecretName };

export const RUNTIME_SECRET_ENV = {
  stripeTestSecretKey: "STRIPE_TEST_SECRET_KEY",
  stripeTestWebhookSecret: "STRIPE_TEST_WEBHOOK_SECRET",
  stripeLiveSecretKey: "STRIPE_LIVE_SECRET_KEY",
  stripeLiveWebhookSecret: "STRIPE_LIVE_WEBHOOK_SECRET",
  paypalTestClientSecret: "PAYPAL_TEST_CLIENT_SECRET",
  paypalLiveClientSecret: "PAYPAL_LIVE_CLIENT_SECRET",
  paypalTestWebhookId: "PAYPAL_TEST_WEBHOOK_ID",
  paypalLiveWebhookId: "PAYPAL_LIVE_WEBHOOK_ID",
  turnstileSecret: "TURNSTILE_SECRET",
  blogApiToken: "BLOG_API_TOKEN",
  smtpPassword: "SMTP_PASSWORD",
} as const;

function readEnv(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

export function readRuntimeSecret(name: RuntimeSecretName): string | null {
  return readEnv(RUNTIME_SECRET_ENV[name]);
}

export function runtimeSecretConfigured(): Record<RuntimeSecretName, boolean> {
  return {
    stripeTestSecretKey: Boolean(readRuntimeSecret("stripeTestSecretKey")),
    stripeTestWebhookSecret: Boolean(
      readRuntimeSecret("stripeTestWebhookSecret"),
    ),
    stripeLiveSecretKey: Boolean(readRuntimeSecret("stripeLiveSecretKey")),
    stripeLiveWebhookSecret: Boolean(
      readRuntimeSecret("stripeLiveWebhookSecret"),
    ),
    paypalTestClientSecret: Boolean(
      readRuntimeSecret("paypalTestClientSecret"),
    ),
    paypalLiveClientSecret: Boolean(
      readRuntimeSecret("paypalLiveClientSecret"),
    ),
    paypalTestWebhookId: Boolean(readRuntimeSecret("paypalTestWebhookId")),
    paypalLiveWebhookId: Boolean(readRuntimeSecret("paypalLiveWebhookId")),
    turnstileSecret: Boolean(readRuntimeSecret("turnstileSecret")),
    blogApiToken: Boolean(readRuntimeSecret("blogApiToken")),
    smtpPassword: Boolean(readRuntimeSecret("smtpPassword")),
  };
}

export function stripeRuntimeSecrets(mode: string | undefined) {
  const live = mode === "live";
  return {
    secretKey: readRuntimeSecret(
      live ? "stripeLiveSecretKey" : "stripeTestSecretKey",
    ),
    webhookSecret: readRuntimeSecret(
      live ? "stripeLiveWebhookSecret" : "stripeTestWebhookSecret",
    ),
  };
}

export function paypalRuntimeSecrets(mode: string | undefined) {
  const live = mode === "live";
  return {
    clientSecret: readRuntimeSecret(
      live ? "paypalLiveClientSecret" : "paypalTestClientSecret",
    ),
    webhookId: readRuntimeSecret(
      live ? "paypalLiveWebhookId" : "paypalTestWebhookId",
    ),
  };
}

export function withSmtpPassword(
  config: Record<string, string>,
): Record<string, string> {
  const password = readRuntimeSecret("smtpPassword");
  return password ? { ...config, "email.smtpPassword": password } : config;
}

/** Runtime secrets from Amplify Gen 3 / process.env. Never expose values to the browser. */

import secretNames from "@/config/secretNames.json";
import {
  RUNTIME_SECRET_CONFIG_KEYS,
  type RuntimeSecretName,
} from "./runtimeSecretFlags";

export type { RuntimeSecretName };
export const RUNTIME_SECRET_ENV: Record<RuntimeSecretName, string> =
  secretNames;

function readEnv(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

export function readRuntimeSecret(name: RuntimeSecretName): string | null {
  return readEnv(RUNTIME_SECRET_ENV[name]);
}

export function runtimeSecretConfigured(): Record<RuntimeSecretName, boolean> {
  return Object.fromEntries(
    (Object.keys(RUNTIME_SECRET_ENV) as RuntimeSecretName[]).map((name) => [
      name,
      Boolean(readRuntimeSecret(name)),
    ]),
  ) as Record<RuntimeSecretName, boolean>;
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

export function withMailSettings(config: Record<string, string>) {
  const result = { ...config };
  for (const name of [
    "smtpHost",
    "smtpPort",
    "smtpUsername",
    "smtpPassword",
    "emailFromAddress",
    "emailFromName",
    "imapHost",
    "imapPort",
  ] as const) {
    const value = readRuntimeSecret(name);
    if (value) result[RUNTIME_SECRET_CONFIG_KEYS[name]] = value;
  }
  return result;
}

export const TURNSTILE_CONFIG_KEYS = {
  enabled: "auth.turnstile.enabled",
  siteKey: "auth.turnstile.siteKey",
  secret: "auth.turnstile.secret",
} as const;

export const TURNSTILE_PUBLIC_CONFIG_KEYS = [
  TURNSTILE_CONFIG_KEYS.enabled,
  TURNSTILE_CONFIG_KEYS.siteKey,
] as const;

export type TurnstilePublicConfig = {
  enabled: boolean;
  siteKey: string;
};

export function parseTurnstileEnabled(
  value: string | null | undefined,
): boolean {
  return value?.trim().toLowerCase() === "true";
}

export function mergeTurnstilePublicConfig(
  values: Partial<Record<string, string | null | undefined>>,
): TurnstilePublicConfig {
  return {
    enabled: parseTurnstileEnabled(values[TURNSTILE_CONFIG_KEYS.enabled]),
    siteKey: values[TURNSTILE_CONFIG_KEYS.siteKey]?.trim() ?? "",
  };
}

export function turnstileSecretConfigured(
  value: string | null | undefined,
): boolean {
  return Boolean(value?.trim());
}

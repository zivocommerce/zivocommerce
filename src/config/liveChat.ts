export const LIVE_CHAT_CONFIG_KEYS = {
  enabled: "support.chat.enabled",
} as const;

export const LIVE_CHAT_PUBLIC_CONFIG_KEYS = [
  LIVE_CHAT_CONFIG_KEYS.enabled,
] as const;

export type LiveChatConfig = {
  enabled: boolean;
};

/** Path segments where third-party chat widgets must not load or display. */
export const LIVE_CHAT_EXCLUDED_PATH_SEGMENTS = [
  "admin",
  "checkout",
  "cart",
  "login",
  "logout",
] as const;

export function parseLiveChatEnabledValue(
  value: string | null | undefined,
): boolean {
  return value?.trim().toLowerCase() === "true";
}

export function mergeLiveChatConfig(
  values: Partial<Record<string, string | null | undefined>>,
): LiveChatConfig {
  return {
    enabled: parseLiveChatEnabledValue(values[LIVE_CHAT_CONFIG_KEYS.enabled]),
  };
}

export function isLiveChatExcludedPath(pathname: string): boolean {
  const segments = pathname.split("/").filter(Boolean);
  return segments.some((segment) =>
    (LIVE_CHAT_EXCLUDED_PATH_SEGMENTS as readonly string[]).includes(segment),
  );
}

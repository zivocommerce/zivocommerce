export const LIVE_CHAT_CONFIG_KEYS = {
  enabled: "support.chat.enabled",
  embedScript: "support.chat.embedScript",
} as const;

export const LIVE_CHAT_PUBLIC_CONFIG_KEYS = [
  LIVE_CHAT_CONFIG_KEYS.enabled,
  LIVE_CHAT_CONFIG_KEYS.embedScript,
] as const;

export type LiveChatConfig = {
  enabled: boolean;
  embedScript: string;
};

export const LIVE_CHAT_EMBED_MAX_LENGTH = 10_000;

/** Usual chat-widget hosts. Other https hosts can still be saved; admin shows a warning. */
export const LIVE_CHAT_ALLOWED_EMBED_HOSTS = new Set([
  "embed.tawk.to",
  "client.crisp.chat",
  "code.tidio.co",
  "widget.freshchat.com",
  "app.chatwoot.com",
  "cdn.livechatinc.com",
  "static.zdassets.com",
  "js.intercomcdn.com",
  "widget.intercom.io",
  "launcher.intercom.io",
]);

/** Path segments where third-party chat widgets must not load or display. */
export const LIVE_CHAT_EXCLUDED_PATH_SEGMENTS = [
  "admin",
  "checkout",
  "cart",
  "login",
  "logout",
] as const;

const BLOCKED_EMBED_PATTERNS: RegExp[] = [
  /<iframe\b/i,
  /<object\b/i,
  /<embed\b/i,
  /javascript:/i,
  /data:text\/html/i,
];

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
    embedScript: values[LIVE_CHAT_CONFIG_KEYS.embedScript]?.trim() ?? "",
  };
}

export function isLiveChatExcludedPath(pathname: string): boolean {
  const segments = pathname.split("/").filter(Boolean);
  return segments.some((segment) =>
    (LIVE_CHAT_EXCLUDED_PATH_SEGMENTS as readonly string[]).includes(segment),
  );
}

function isAllowedEmbedHost(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase();
  if (LIVE_CHAT_ALLOWED_EMBED_HOSTS.has(normalized)) return true;
  for (const allowed of LIVE_CHAT_ALLOWED_EMBED_HOSTS) {
    if (normalized.endsWith(`.${allowed}`)) return true;
  }
  return false;
}

export function extractHttpsUrlsFromEmbedScript(content: string): string[] {
  const urls = new Set<string>();
  const patterns = [
    /\bsrc\s*=\s*['"]([^'"]+)['"]/gi,
    /['"](https:\/\/[^'"]+)['"]/gi,
  ];

  for (const pattern of patterns) {
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(content)) !== null) {
      urls.add(match[1].trim());
    }
  }

  return [...urls];
}

export type LiveChatEmbedErrorCode =
  | "empty"
  | "tooLong"
  | "disallowed"
  | "noHttpsUrl"
  | "invalidUrl"
  | "httpsOnly";

export type LiveChatEmbedValidationResult =
  | { ok: true; scriptUrls: string[]; unknownHosts: string[] }
  | {
      ok: false;
      code: LiveChatEmbedErrorCode;
      error: string;
      detail?: string;
    };

export function validateLiveChatEmbedScript(
  content: string,
): LiveChatEmbedValidationResult {
  const trimmed = content.trim();

  if (!trimmed) {
    return { ok: false, code: "empty", error: "Embed code cannot be empty" };
  }

  if (trimmed.length > LIVE_CHAT_EMBED_MAX_LENGTH) {
    return {
      ok: false,
      code: "tooLong",
      error: `Embed code is too long (max ${LIVE_CHAT_EMBED_MAX_LENGTH} characters)`,
    };
  }

  for (const pattern of BLOCKED_EMBED_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        ok: false,
        code: "disallowed",
        error:
          "Embed code contains disallowed content (iframe, javascript:, …)",
      };
    }
  }

  const urls = extractHttpsUrlsFromEmbedScript(trimmed);
  if (urls.length === 0) {
    return {
      ok: false,
      code: "noHttpsUrl",
      error:
        "No https script URL found. Paste the full embed snippet from your provider.",
    };
  }

  const unknownHosts = new Set<string>();
  for (const rawUrl of urls) {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return {
        ok: false,
        code: "invalidUrl",
        error: `Invalid URL: ${rawUrl}`,
        detail: rawUrl,
      };
    }

    if (parsed.protocol !== "https:") {
      return {
        ok: false,
        code: "httpsOnly",
        error: "Only https script URLs are allowed",
      };
    }

    if (!isAllowedEmbedHost(parsed.hostname)) {
      unknownHosts.add(parsed.hostname);
    }
  }

  return { ok: true, scriptUrls: urls, unknownHosts: [...unknownHosts] };
}

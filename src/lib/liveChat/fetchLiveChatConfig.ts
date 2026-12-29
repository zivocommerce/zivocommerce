import {
  LIVE_CHAT_PUBLIC_CONFIG_KEYS,
  mergeLiveChatConfig,
  type LiveChatConfig,
} from "@/config/liveChat";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";

const CACHE_TTL_MS = 30_000;

let cachedConfig: LiveChatConfig | null = null;
let cachedAt = 0;

export function invalidateLiveChatConfigCache() {
  cachedConfig = null;
  cachedAt = 0;
}

export async function fetchLiveChatConfig(): Promise<LiveChatConfig> {
  const now = Date.now();
  if (cachedConfig && now - cachedAt < CACHE_TTL_MS) {
    return cachedConfig;
  }

  try {
    const values = await fetchPublicConfig(LIVE_CHAT_PUBLIC_CONFIG_KEYS);
    cachedConfig = mergeLiveChatConfig(values);
  } catch (error) {
    console.error("Failed to load live chat config:", error);
    cachedConfig = mergeLiveChatConfig({});
  }

  cachedAt = now;
  return cachedConfig;
}

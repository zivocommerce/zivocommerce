import {
  TURNSTILE_PUBLIC_CONFIG_KEYS,
  mergeTurnstilePublicConfig,
  type TurnstilePublicConfig,
} from "@/config/turnstile";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";

const CACHE_TTL_MS = 30_000;

let cachedConfig: TurnstilePublicConfig | null = null;
let cachedAt = 0;

export function invalidateTurnstileConfigCache() {
  cachedConfig = null;
  cachedAt = 0;
}

export async function fetchTurnstileConfig(): Promise<TurnstilePublicConfig> {
  const now = Date.now();
  if (cachedConfig && now - cachedAt < CACHE_TTL_MS) {
    return cachedConfig;
  }

  try {
    const values = await fetchPublicConfig(TURNSTILE_PUBLIC_CONFIG_KEYS);
    cachedConfig = mergeTurnstilePublicConfig(values);
    cachedAt = now;
    return cachedConfig;
  } catch (error) {
    console.error("Failed to load Turnstile config:", error);
    return mergeTurnstilePublicConfig({});
  }
}

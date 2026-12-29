import {
  GOOGLE_ANALYTICS_PUBLIC_CONFIG_KEYS,
  mergeGoogleAnalyticsConfig,
  type GoogleAnalyticsConfig,
} from "@/config/googleAnalytics";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";

const CACHE_TTL_MS = 30_000;

let cachedConfig: GoogleAnalyticsConfig | null = null;
let cachedAt = 0;

export function invalidateGoogleAnalyticsConfigCache() {
  cachedConfig = null;
  cachedAt = 0;
}

export async function fetchGoogleAnalyticsConfig(): Promise<GoogleAnalyticsConfig> {
  const now = Date.now();
  if (cachedConfig && now - cachedAt < CACHE_TTL_MS) {
    return cachedConfig;
  }

  try {
    const values = await fetchPublicConfig(GOOGLE_ANALYTICS_PUBLIC_CONFIG_KEYS);
    cachedConfig = mergeGoogleAnalyticsConfig(values);
  } catch (error) {
    console.error("Failed to load Google Analytics config:", error);
    cachedConfig = mergeGoogleAnalyticsConfig({});
  }

  cachedAt = now;
  return cachedConfig;
}

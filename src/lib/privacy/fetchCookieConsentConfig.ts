import {
  COOKIE_CONSENT_PUBLIC_CONFIG_KEYS,
  mergeCookieConsentConfig,
  type CookieConsentConfig,
} from "@/config/cookieConsent";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";

const CACHE_TTL_MS = 30_000;

let cachedConfig: CookieConsentConfig | null = null;
let cachedAt = 0;

export function invalidateCookieConsentConfigCache() {
  cachedConfig = null;
  cachedAt = 0;
}

export async function fetchCookieConsentConfig(): Promise<CookieConsentConfig> {
  const now = Date.now();
  if (cachedConfig && now - cachedAt < CACHE_TTL_MS) {
    return cachedConfig;
  }

  try {
    const values = await fetchPublicConfig(COOKIE_CONSENT_PUBLIC_CONFIG_KEYS);
    cachedConfig = mergeCookieConsentConfig(values);
  } catch (error) {
    console.error("Failed to load cookie consent config:", error);
    cachedConfig = mergeCookieConsentConfig({});
  }

  cachedAt = now;
  return cachedConfig;
}

export const fetchCookieConsentConfigForMiddleware = fetchCookieConsentConfig;

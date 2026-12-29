import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
import {
  STOREFRONT_LOCALES_PUBLIC_CONFIG_KEYS,
  mergeEnabledLocales,
} from "@/config/storefrontLocales";
import { publishEnabledContentLanguages } from "@/lib/i18n/enabledContentLanguages";

/** Runtime-enabled storefront URL locales. Uncached for middleware. */
export async function fetchEnabledLocales(): Promise<string[]> {
  try {
    const values = await fetchPublicConfig(
      STOREFRONT_LOCALES_PUBLIC_CONFIG_KEYS,
    );
    const next = mergeEnabledLocales(values);
    publishEnabledContentLanguages(next);
    return next;
  } catch (error) {
    console.error("Failed to load enabled locales:", error);
    const fallback = mergeEnabledLocales({});
    publishEnabledContentLanguages(fallback);
    return fallback;
  }
}

export function isLocaleEnabled(
  locale: string,
  enabled: readonly string[],
): boolean {
  return enabled.includes(locale);
}

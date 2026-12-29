import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
import {
  STOREFRONT_LOCALES_PUBLIC_CONFIG_KEYS,
  mergeEnabledLocales,
} from "@/config/storefrontLocales";
import { storefrontFetchInit } from "@/lib/cache/readStorefrontRevision";
import { rethrowStorefrontCacheSignal } from "@/lib/cache/storefrontRevision";
import { CACHE_TAGS } from "@/lib/cache/tags";
import { publishEnabledContentLanguages } from "@/lib/i18n/enabledContentLanguages";

/** Tagged Data Cache copy for storefront pages. Do not call from middleware. */
export async function fetchStorefrontEnabledLocales(): Promise<string[]> {
  try {
    const values = await fetchPublicConfig(
      STOREFRONT_LOCALES_PUBLIC_CONFIG_KEYS,
      await storefrontFetchInit({ tags: [CACHE_TAGS.siteContent] }),
    );
    const locales = mergeEnabledLocales(values);
    publishEnabledContentLanguages(locales);
    return locales;
  } catch (error) {
    rethrowStorefrontCacheSignal(error);
    console.error("Failed to load storefront locales:", error);
    const fallback = mergeEnabledLocales({});
    publishEnabledContentLanguages(fallback);
    return fallback;
  }
}

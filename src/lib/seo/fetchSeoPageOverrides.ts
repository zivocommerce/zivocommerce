import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
import {
  SEO_CONFIG_KEYS,
  parseSeoPageOverrides,
  type SeoPageOverrides,
} from "@/config/seoPages";
import { storefrontFetchInit } from "@/lib/cache/readStorefrontRevision";
import { rethrowStorefrontCacheSignal } from "@/lib/cache/storefrontRevision";
import { CACHE_TAGS } from "@/lib/cache/tags";

export async function fetchSeoPageOverrides(): Promise<SeoPageOverrides> {
  try {
    const values = await fetchPublicConfig(
      [SEO_CONFIG_KEYS.pages],
      await storefrontFetchInit({ tags: [CACHE_TAGS.siteContent] }),
    );
    return parseSeoPageOverrides(values[SEO_CONFIG_KEYS.pages]);
  } catch (error) {
    rethrowStorefrontCacheSignal(error);
    console.error("Failed to load SEO page overrides:", error);
    return {};
  }
}

import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
import {
  PUBLIC_SITE_CONFIG_KEYS,
  getDefaultSiteSettings,
  mergeSiteSettingsFromConfig,
  type SiteSettings,
} from "@/config/siteSettings";
import { storefrontFetchInit } from "@/lib/cache/readStorefrontRevision";
import { rethrowStorefrontCacheSignal } from "@/lib/cache/storefrontRevision";
import { CACHE_TAGS } from "@/lib/cache/tags";

export async function fetchSiteSettings(): Promise<SiteSettings> {
  try {
    const values = await fetchPublicConfig(
      PUBLIC_SITE_CONFIG_KEYS,
      await storefrontFetchInit({ tags: [CACHE_TAGS.siteContent] }),
    );
    return mergeSiteSettingsFromConfig(values);
  } catch (error) {
    rethrowStorefrontCacheSignal(error);
    console.error("Failed to load site settings:", error);
    return getDefaultSiteSettings();
  }
}

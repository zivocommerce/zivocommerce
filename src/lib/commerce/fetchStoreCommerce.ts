import { cache } from "react";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
import {
  STORE_COMMERCE_PUBLIC_CONFIG_KEYS,
  getDefaultStoreCommerceSettings,
  mergeStoreCommerceFromConfig,
  type StoreCommerceSettings,
} from "@/config/storeCommerce";
import { storefrontFetchInit } from "@/lib/cache/readStorefrontRevision";
import { rethrowStorefrontCacheSignal } from "@/lib/cache/storefrontRevision";
import { CACHE_TAGS } from "@/lib/cache/tags";

export function invalidateStoreCommerceCache() {
  // The next storefront read misses this copy after the shared revision bumps.
}

export async function fetchStoreCommerce(): Promise<StoreCommerceSettings> {
  try {
    const values = await fetchPublicConfig(
      STORE_COMMERCE_PUBLIC_CONFIG_KEYS,
      await storefrontFetchInit({ tags: [CACHE_TAGS.siteContent] }),
    );
    return mergeStoreCommerceFromConfig(values);
  } catch (error) {
    rethrowStorefrontCacheSignal(error);
    console.error("Failed to load store commerce settings:", error);
    return getDefaultStoreCommerceSettings();
  }
}

export const getStoreCommerce = cache(fetchStoreCommerce);

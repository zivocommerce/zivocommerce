import { cache } from "react";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
import {
  AFTER_SALES_PUBLIC_CONFIG_KEYS,
  mergeAfterSalesConfig,
  type AfterSalesConfig,
} from "@/config/afterSales";
import { storefrontFetchInit } from "@/lib/cache/readStorefrontRevision";
import { rethrowStorefrontCacheSignal } from "@/lib/cache/storefrontRevision";
import { CACHE_TAGS } from "@/lib/cache/tags";

export async function fetchAfterSalesConfig(): Promise<AfterSalesConfig> {
  try {
    const values = await fetchPublicConfig(
      AFTER_SALES_PUBLIC_CONFIG_KEYS,
      await storefrontFetchInit({ tags: [CACHE_TAGS.siteContent] }),
    );
    return mergeAfterSalesConfig(values);
  } catch (error) {
    rethrowStorefrontCacheSignal(error);
    console.error("Failed to load after-sales settings:", error);
    return mergeAfterSalesConfig({});
  }
}

export const getAfterSalesConfig = cache(fetchAfterSalesConfig);

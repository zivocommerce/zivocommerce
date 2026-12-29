import { rethrowStorefrontCacheSignal } from "@/lib/cache/storefrontRevision";

/** Storefront list reads degrade to an empty result instead of failing the page. */
export async function storefrontList<T>(
  label: string,
  read: () => Promise<T[]>,
): Promise<T[]> {
  try {
    return await read();
  } catch (error) {
    rethrowStorefrontCacheSignal(error);
    console.error(label, error);
    return [];
  }
}

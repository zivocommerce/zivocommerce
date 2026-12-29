import { createClient } from "@aws-amplifygen3/backend-client-js";
import { isDynamicServerUsageError } from "@/lib/cache/storefrontRevision";

export async function fetchPublicConfig(
  keys?: readonly string[],
  init: Pick<RequestInit, "cache" | "next"> & {
    headers?: Record<string, string>;
  } = {},
): Promise<Record<string, string | undefined>> {
  const endpoint = process.env.AMPLIFY_BACKEND_URL;
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!endpoint || !key || keys?.length === 0) return {};

  const { headers, ...cacheOptions } = init;
  const client = createClient(endpoint, key, {
    db: { retry: false },
    global: {
      fetch: (input, requestInit) => {
        const merged = new Headers(requestInit?.headers);
        if (headers) {
          for (const [name, value] of Object.entries(headers))
            merged.set(name, value);
        }
        return fetch(input, {
          ...requestInit,
          headers: merged,
          cache: cacheOptions.next
            ? undefined
            : (cacheOptions.cache ?? "no-store"),
          ...(cacheOptions.next ? { next: cacheOptions.next } : {}),
        });
      },
    },
  });
  let data: unknown;
  try {
    const result = await client
      .rpc("read_storefront_config", {
        requested_keys: keys ?? null,
      })
      .throwOnError();
    data = result.data;
  } catch (error) {
    const status =
      error &&
      typeof error === "object" &&
      "status" in error &&
      typeof error.status === "number"
        ? error.status
        : 502;
    if (isDynamicServerUsageError(error)) throw error;
    throw new Error(`Storefront config HTTP ${status}`, { cause: error });
  }
  const values: unknown = data;
  if (
    !values ||
    typeof values !== "object" ||
    Array.isArray(values) ||
    Object.values(values).some((value) => typeof value !== "string")
  ) {
    throw new Error("Invalid storefront config response");
  }
  return values as Record<string, string>;
}

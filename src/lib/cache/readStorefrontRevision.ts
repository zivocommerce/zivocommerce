import type { AsyncLocalStorage } from "node:async_hooks";
import { cache as reactCache } from "react";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
import { STOREFRONT_DATA_REVISION_KEY } from "@/config/storefrontDataRevision";
import { STOREFRONT_REVALIDATE_SECONDS } from "@/lib/cache/storefrontRevalidate";
import {
  isDynamicServerUsageError,
  rethrowStorefrontCacheSignal,
  STOREFRONT_REVISION_HEADER,
  StorefrontRevisionReadError,
} from "@/lib/cache/storefrontRevision";

/** Next's server provides React.cache. A unit test can load this file without it. */
function cachePerRequest<T extends () => Promise<unknown>>(fn: T): T {
  return typeof reactCache === "function" ? reactCache(fn) : fn;
}

/** Uncached so a render after an admin write reads the latest revision. */
export async function fetchStorefrontDataRevision(): Promise<string> {
  try {
    const values = await fetchPublicConfig([STOREFRONT_DATA_REVISION_KEY]);
    return values[STOREFRONT_DATA_REVISION_KEY]?.trim() || "0";
  } catch (error) {
    rethrowStorefrontCacheSignal(error);
    throw new StorefrontRevisionReadError(
      "Failed to read storefront data revision",
      { cause: error },
    );
  }
}

/**
 * Per server instance. During a backend outage this keeps the Data Cache
 * usable, at the cost of missing any bump made while reads are failing.
 */
let lastKnownRevision: string | null = null;

async function loadStorefrontDataRevision(): Promise<string | null> {
  try {
    const revision = await fetchStorefrontDataRevision();
    lastKnownRevision = revision;
    return revision;
  } catch (error) {
    if (isDynamicServerUsageError(error)) throw error;
    console.error(
      lastKnownRevision === null
        ? "Storefront data revision unavailable; reading storefront data uncached:"
        : `Storefront data revision unavailable; reusing ${lastKnownRevision}:`,
      error,
    );
    return lastKnownRevision;
  }
}

const readRevisionPerRender = cachePerRequest(loadStorefrontDataRevision);

type RevisionScope = { revision?: Promise<string | null> };

/**
 * Client components bundle this module too, and webpack cannot resolve
 * "node:async_hooks" for the browser. Next's server runtime puts
 * AsyncLocalStorage on globalThis; the browser has none.
 */
const AsyncLocalStorageCtor = (
  globalThis as { AsyncLocalStorage?: typeof AsyncLocalStorage }
).AsyncLocalStorage;

/** React.cache has no request scope in Route Handlers, so they open this one. */
const routeRevisionScope = AsyncLocalStorageCtor
  ? new AsyncLocalStorageCtor<RevisionScope>()
  : null;

export function withStorefrontRevisionScope<T>(
  fn: () => Promise<T>,
): Promise<T> {
  return routeRevisionScope ? routeRevisionScope.run({}, fn) : fn();
}

/**
 * This request's revision. Falls back to the last value this instance read,
 * or null when it has never read one.
 */
export function readStorefrontDataRevision(): Promise<string | null> {
  const scope = routeRevisionScope?.getStore();
  if (!scope) return readRevisionPerRender();
  scope.revision ??= loadStorefrontDataRevision();
  return scope.revision;
}

export type StorefrontFetchInit = {
  headers: Record<string, string>;
} & Pick<RequestInit, "cache" | "next">;

/**
 * Revision header and Data Cache options for a storefront read.
 * With no revision at all a cached body could belong to any generation, so
 * the read skips the Data Cache instead.
 */
export async function storefrontFetchInit({
  revalidate = STOREFRONT_REVALIDATE_SECONDS,
  tags,
}: {
  revalidate?: number;
  tags?: string[];
} = {}): Promise<StorefrontFetchInit> {
  const revision = await readStorefrontDataRevision();
  if (revision === null) {
    return { headers: {}, cache: "no-store" };
  }
  return {
    headers: { [STOREFRONT_REVISION_HEADER]: revision },
    next: { revalidate, ...(tags?.length ? { tags } : {}) },
  };
}

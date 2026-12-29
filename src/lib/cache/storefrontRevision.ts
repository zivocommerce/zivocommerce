import { STOREFRONT_DATA_REVISION_KEY } from "@/config/storefrontDataRevision";

/** Included in the Data Cache key. fetchCacheKey keeps every header except traceparent. */
export const STOREFRONT_REVISION_HEADER = "x-storefront-revision";

export class StorefrontRevisionReadError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "StorefrontRevisionReadError";
  }
}

/** Next throws this while prerendering a no-store read. Callers must not swallow it. */
export function isDynamicServerUsageError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    (error as { digest?: unknown }).digest === "DYNAMIC_SERVER_USAGE"
  );
}

export function rethrowStorefrontCacheSignal(error: unknown): void {
  if (isDynamicServerUsageError(error)) throw error;
}

/**
 * A successful payload with no row is generation "0".
 * An unreadable payload throws so the render cannot reuse the previous generation.
 */
export function revisionFromPublicConfig(payload: unknown): string {
  if (typeof payload !== "string") {
    throw new StorefrontRevisionReadError(
      "getPublicConfig returned no storefront revision",
    );
  }

  let values: unknown;
  try {
    values = JSON.parse(payload);
  } catch (error) {
    throw new StorefrontRevisionReadError("Invalid getPublicConfig payload", {
      cause: error,
    });
  }

  if (!values || typeof values !== "object" || Array.isArray(values)) {
    throw new StorefrontRevisionReadError("Invalid getPublicConfig payload");
  }

  const value = (values as Record<string, unknown>)[
    STOREFRONT_DATA_REVISION_KEY
  ];
  if (typeof value !== "string" || !value.trim()) return "0";
  return value.trim();
}

/** Date.now() unless the stored generation is already at least that, then stored + 1. */
export function nextStorefrontDataRevision(
  current: string,
  now = Date.now(),
): string {
  const stored = Number(current);
  if (Number.isFinite(stored) && stored >= now) {
    return String(stored + 1);
  }
  return String(now);
}

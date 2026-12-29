/**
 * How long a cached storefront read stays fresh.
 * The page itself is not cached: one no-store read of storefront.dataRevision
 * sets this render's lifetime to zero. Catalog fetches send that revision on
 * a request header and keep this revalidate value, so the Data Cache holds
 * the response body for a day and misses when an admin save bumps the number.
 * The bump uses a millisecond timestamp so a reset database cannot reuse a
 * still-fresh cache entry from the previous revision sequence.
 * Price and stock stay uncached and are read live from /api/product-offer.
 */
export const STOREFRONT_REVALIDATE_SECONDS = 60 * 60 * 24;

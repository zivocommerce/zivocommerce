/**
 * Official and admin image keys include a timestamp or content hash, so a
 * long cache is safe. CloudFront was sending these objects with no
 * Cache-Control, so repeat views re-downloaded them.
 */
export const PUBLIC_IMAGE_CACHE_CONTROL = "public, max-age=31536000, immutable";

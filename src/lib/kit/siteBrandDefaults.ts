/**
 * Storefront brand fallbacks used when SystemConfig is empty.
 * Runtime brand comes from `site.name` / `site.url` / `site.tagline`.
 * Optional env overrides: SITE_NAME, NEXT_PUBLIC_SITE_URL, SITE_URL, SITE_TAGLINE.
 */
export function defaultSiteName(): string {
  return process.env.SITE_NAME?.trim() || "ZivoCommerce";
}

export function defaultSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.SITE_URL?.trim() ||
    "http://localhost:3000";
  return raw.replace(/\/$/, "");
}

export function defaultSiteTagline(): string {
  return process.env.SITE_TAGLINE?.trim() || "";
}

/**
 * Allowlist for getPublicConfig. Keep in sync with src/config/publicSystemConfigKeys.ts.
 */

/** Storefront cache generation. Not an operator setting. */
export const STOREFRONT_DATA_REVISION_KEY = "storefront.dataRevision";

export const PUBLIC_SYSTEM_CONFIG_KEYS = [
  "site.name",
  "site.url",
  "site.tagline",
  "site.names",
  "site.logoUrl",
  "site.logoWhiteUrl",
  "site.faviconUrl",
  "site.companyName",
  "site.companyAddress",
  "site.companyPhone",
  "site.companyEmail",
  "site.companyInfoVisible",
  "site.timezone",
  "site.theme",
  "site.themeStudio",
  "cache_version",
  "seo.pages",
  "shipping.allowedCountries",
  "shipping.enabled",
  "pickup.enabled",
  "payment.mock.enabled",
  "payment.stripe.enabled",
  "payment.stripe.mode",
  "payment.stripe.test.publishable_key",
  "payment.stripe.live.publishable_key",
  "payment.paypal.enabled",
  "payment.paypal.mode",
  "payment.paypal.test.client_id",
  "payment.paypal.live.client_id",
  "referral_payout_enabled",
  "referral_payout_min_amount",
  "site.locales.enabled",
  "support.chat.enabled",
  "support.chat.embedScript",
  "privacy.cookieConsent.enabled",
  "privacy.cookieConsent.copy",
  "analytics.ga.measurementId",
  "auth.turnstile.enabled",
  "auth.turnstile.siteKey",
  "store.currency",
  "store.tax.enabled",
  "store.tax.rate",
  "checkout.guest.enabled",
  "afterSales.enabled",
  "afterSales.windowDays",
  STOREFRONT_DATA_REVISION_KEY,
] as const;

export type PublicSystemConfigKey = (typeof PUBLIC_SYSTEM_CONFIG_KEYS)[number];

export const PUBLIC_SYSTEM_CONFIG_KEY_SET = new Set<string>(
  PUBLIC_SYSTEM_CONFIG_KEYS,
);

export function filterPublicConfigKeys(
  keys: Array<string | null | undefined> | null | undefined,
): string[] {
  const normalized = keys?.filter(
    (key): key is string => typeof key === "string" && key.length > 0,
  );
  if (!normalized?.length) {
    return [...PUBLIC_SYSTEM_CONFIG_KEYS];
  }
  return normalized.filter((key) => PUBLIC_SYSTEM_CONFIG_KEY_SET.has(key));
}

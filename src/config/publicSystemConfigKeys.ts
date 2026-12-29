import { PUBLIC_SITE_CONFIG_KEYS } from "@/config/siteSettings";
import { SHIPPING_CONFIG_KEYS } from "@/lib/kit/shippingCountriesConfig";
import { DELIVERY_PUBLIC_CONFIG_KEYS } from "@/config/pickup";
import { PAYMENT_PUBLIC_CONFIG_KEYS } from "@/config/paymentProviders";
import { LIVE_CHAT_PUBLIC_CONFIG_KEYS } from "@/config/liveChat";
import { COOKIE_CONSENT_PUBLIC_CONFIG_KEYS } from "@/config/cookieConsent";
import { GOOGLE_ANALYTICS_PUBLIC_CONFIG_KEYS } from "@/config/googleAnalytics";
import { TURNSTILE_PUBLIC_CONFIG_KEYS } from "@/config/turnstile";
import { SEO_CONFIG_KEYS } from "@/config/seoPages";
import { STOREFRONT_LOCALES_PUBLIC_CONFIG_KEYS } from "@/config/storefrontLocales";
import { STORE_COMMERCE_PUBLIC_CONFIG_KEYS } from "@/config/storeCommerce";
import { AFTER_SALES_PUBLIC_CONFIG_KEYS } from "@/config/afterSales";
import { STOREFRONT_DATA_REVISION_KEY } from "@/config/storefrontDataRevision";

export const REFERRAL_PAYOUT_CONFIG_KEYS = {
  enabled: "referral_payout_enabled",
  minAmount: "referral_payout_min_amount",
} as const;

export const PUBLIC_SYSTEM_CONFIG_KEYS = [
  ...PUBLIC_SITE_CONFIG_KEYS,
  SEO_CONFIG_KEYS.pages,
  SHIPPING_CONFIG_KEYS.allowedCountries,
  ...DELIVERY_PUBLIC_CONFIG_KEYS,
  ...PAYMENT_PUBLIC_CONFIG_KEYS,
  REFERRAL_PAYOUT_CONFIG_KEYS.enabled,
  REFERRAL_PAYOUT_CONFIG_KEYS.minAmount,
  ...STOREFRONT_LOCALES_PUBLIC_CONFIG_KEYS,
  ...LIVE_CHAT_PUBLIC_CONFIG_KEYS,
  ...COOKIE_CONSENT_PUBLIC_CONFIG_KEYS,
  ...GOOGLE_ANALYTICS_PUBLIC_CONFIG_KEYS,
  ...TURNSTILE_PUBLIC_CONFIG_KEYS,
  ...STORE_COMMERCE_PUBLIC_CONFIG_KEYS,
  ...AFTER_SALES_PUBLIC_CONFIG_KEYS,
  STOREFRONT_DATA_REVISION_KEY,
] as const;

import {
  CHECKOUT_CONFIG_KEYS,
  parseGuestCheckoutEnabled,
} from "@/config/checkoutSettings";

/** Store-wide currency, optional checkout tax, and guest checkout. */

export const STORE_COMMERCE_CONFIG_KEYS = {
  currency: "store.currency",
  taxEnabled: "store.tax.enabled",
  taxRate: "store.tax.rate",
} as const;

export const STORE_COMMERCE_PUBLIC_CONFIG_KEYS = [
  STORE_COMMERCE_CONFIG_KEYS.currency,
  STORE_COMMERCE_CONFIG_KEYS.taxEnabled,
  STORE_COMMERCE_CONFIG_KEYS.taxRate,
  CHECKOUT_CONFIG_KEYS.guestEnabled,
] as const;

/** Currencies a store administrator can select for the whole store. */
export const STORE_CURRENCIES = ["USD", "EUR", "HKD"] as const;

export type StoreCurrency = (typeof STORE_CURRENCIES)[number];

export const DEFAULT_STORE_CURRENCY: StoreCurrency = "USD";

export type StoreCommerceSettings = {
  currency: StoreCurrency;
  taxEnabled: boolean;
  /** Percent added to subtotal when taxEnabled (prices treated as ex-tax). */
  taxRate: number;
  /** Storefront guest checkout. Default off. */
  guestCheckoutEnabled: boolean;
};

export function isStoreCurrency(value: unknown): value is StoreCurrency {
  return (
    typeof value === "string" &&
    (STORE_CURRENCIES as readonly string[]).includes(value)
  );
}

export function parseStoreCurrencyValue(
  value: string | null | undefined,
): StoreCurrency {
  const normalized = value?.trim().toUpperCase();
  return isStoreCurrency(normalized) ? normalized : DEFAULT_STORE_CURRENCY;
}

export function parseTaxEnabledValue(
  value: string | null | undefined,
): boolean {
  return value?.trim().toLowerCase() === "true";
}

export function parseTaxRateValue(value: string | null | undefined): number {
  if (value == null || value.trim() === "") return 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 100) return 0;
  return n;
}

export function getDefaultStoreCommerceSettings(): StoreCommerceSettings {
  return {
    currency: DEFAULT_STORE_CURRENCY,
    taxEnabled: false,
    taxRate: 0,
    guestCheckoutEnabled: false,
  };
}

export function mergeStoreCommerceFromConfig(
  values: Partial<Record<string, string | null | undefined>>,
): StoreCommerceSettings {
  return {
    currency: parseStoreCurrencyValue(
      values[STORE_COMMERCE_CONFIG_KEYS.currency],
    ),
    taxEnabled: parseTaxEnabledValue(
      values[STORE_COMMERCE_CONFIG_KEYS.taxEnabled],
    ),
    taxRate: parseTaxRateValue(values[STORE_COMMERCE_CONFIG_KEYS.taxRate]),
    guestCheckoutEnabled: parseGuestCheckoutEnabled(
      values[CHECKOUT_CONFIG_KEYS.guestEnabled],
    ),
  };
}

/** Tax on merchandise subtotal (ex-tax list prices). Shipping is excluded in v1. */
export function computeStoreTax(
  subtotal: number,
  settings: Pick<StoreCommerceSettings, "taxEnabled" | "taxRate">,
): number {
  if (!settings.taxEnabled || settings.taxRate <= 0 || subtotal <= 0) {
    return 0;
  }
  return Math.round(subtotal * (settings.taxRate / 100) * 100) / 100;
}

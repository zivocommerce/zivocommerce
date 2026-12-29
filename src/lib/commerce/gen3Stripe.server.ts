import { isStoreCurrency, type StoreCurrency } from "@/config/storeCommerce";

export const GEN3_STRIPE_SOURCE = "zivocommerce_gen3";
export const ORDER_ID_PATTERN =
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Stripe presentment minimums in minor units for the store currencies. */
const STRIPE_MIN_MINOR: Record<StoreCurrency, number> = {
  USD: 50,
  EUR: 50,
  HKD: 400,
};

export function parseGen3StripeCurrency(value: unknown): StoreCurrency | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toUpperCase();
  return isStoreCurrency(normalized) ? normalized : null;
}

export function gen3StripeCurrencyCode(currency: StoreCurrency): string {
  return currency.toLowerCase();
}

export function gen3StripeMinorUnits(
  total: unknown,
  currency: StoreCurrency,
): number | null {
  if (typeof total !== "number" && typeof total !== "string") return null;
  const parts = /^(\d{1,6})(?:\.(\d{1,2})0*)?$/.exec(String(total));
  if (!parts) return null;

  const minor =
    Number(parts[1]) * 100 + Number((parts[2] ?? "").padEnd(2, "0"));
  return minor >= STRIPE_MIN_MINOR[currency] && minor <= 99_999_999
    ? minor
    : null;
}

export function gen3StripeMajorUnits(minor: number): string {
  return `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, "0")}`;
}

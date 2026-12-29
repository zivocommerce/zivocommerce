import { normalizeShippingCountry } from "./shippingCountry";

/** Keep in sync with `SHIPPING_COUNTRIES` in src/config/countries.ts */
export const SHIPPING_COUNTRY_CODES = [
  "AR",
  "AU",
  "AT",
  "BD",
  "BE",
  "BR",
  "BN",
  "KH",
  "CA",
  "CL",
  "CN",
  "CO",
  "CZ",
  "DK",
  "EG",
  "FI",
  "FR",
  "DE",
  "GR",
  "HK",
  "HU",
  "IN",
  "ID",
  "IE",
  "IL",
  "IT",
  "JP",
  "KZ",
  "LA",
  "MO",
  "MY",
  "MX",
  "MN",
  "MM",
  "NL",
  "NZ",
  "NO",
  "PK",
  "PH",
  "PL",
  "PT",
  "QA",
  "RO",
  "RU",
  "SA",
  "SG",
  "ZA",
  "KR",
  "ES",
  "LK",
  "SE",
  "CH",
  "TW",
  "TH",
  "TR",
  "AE",
  "GB",
  "US",
  "VN",
] as const;

export const SHIPPING_COUNTRY_CODE_SET = new Set<string>(
  SHIPPING_COUNTRY_CODES,
);

export const SHIPPING_CONFIG_KEYS = {
  allowedCountries: "shipping.allowedCountries",
} as const;

export function sanitizeAllowedCountryCodes(codes: unknown): string[] {
  if (!Array.isArray(codes)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const code of codes) {
    if (typeof code !== "string") continue;
    const normalized = normalizeShippingCountry(code);
    if (!SHIPPING_COUNTRY_CODE_SET.has(normalized) || seen.has(normalized)) {
      continue;
    }
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

export function parseAllowedCountryCodesValue(
  value: string | null | undefined,
): string[] | null {
  if (value == null || value.trim() === "") return null;
  try {
    const sanitized = sanitizeAllowedCountryCodes(JSON.parse(value));
    return sanitized.length > 0 ? sanitized : null;
  } catch {
    return null;
  }
}

export function isCountryAllowedForShipping(
  country: string,
  allowedCountries: string[] | null,
): boolean {
  const normalized = normalizeShippingCountry(country);
  if (!normalized) return false;
  const effective =
    allowedCountries && allowedCountries.length > 0
      ? allowedCountries
      : [...SHIPPING_COUNTRY_CODES];
  return effective.some(
    (code) => normalizeShippingCountry(code) === normalized,
  );
}

import { SHIPPING_COUNTRY_CODES, SHIPPING_COUNTRY_CODE_SET } from "./countries";
import { normalizeShippingCountry } from "@/utils/shippingCountry";

export function getDefaultAllowedCountryCodes(): string[] {
  return [...SHIPPING_COUNTRY_CODES];
}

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

/** null config enables every catalog country. */
export function resolveEffectiveAllowedCountries(
  configured: string[] | null,
): string[] {
  return configured && configured.length > 0
    ? configured
    : getDefaultAllowedCountryCodes();
}

export function isShippingCountryAllowed(
  country: string,
  allowedCodes: string[] | null | undefined,
): boolean {
  const normalized = normalizeShippingCountry(country);
  if (!normalized) return false;
  if (allowedCodes == null) return true;
  return allowedCodes.some(
    (code) => normalizeShippingCountry(code) === normalized,
  );
}

export function serializeAllowedCountryCodes(codes: string[]): string {
  return JSON.stringify(sanitizeAllowedCountryCodes(codes));
}

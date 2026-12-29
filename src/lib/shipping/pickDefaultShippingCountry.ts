import { getDefaultAllowedCountryCodes } from "@/config/shippingCountries";

function normalizeCodes(codes: string[] | null | undefined): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const code of codes ?? []) {
    const normalized = code.trim().toUpperCase();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

function isUnrestrictedAllowlist(allowed: string[]): boolean {
  const defaults = getDefaultAllowedCountryCodes();
  if (allowed.length !== defaults.length) return false;
  const set = new Set(allowed);
  return defaults.every((code) => set.has(code));
}

/** First country from a restricted shipping allowlist; empty if every catalog country is enabled. */
export function pickDefaultShippingCountry(
  allowedCodes: string[] | null | undefined,
): string {
  const allowed = normalizeCodes(allowedCodes);
  if (allowed.length === 0 || isUnrestrictedAllowlist(allowed)) return "";
  return allowed[0];
}

/** Keep a valid / preserved country; otherwise use the allowlist default. */
export function coerceAddressCountry(
  country: string,
  allowedCodes: string[] | null | undefined,
  options?: { preserveIfUnknown?: boolean },
): string {
  const allowed = normalizeCodes(allowedCodes);
  const current = country.trim().toUpperCase();
  if (allowed.length === 0) return current;
  if (current && allowed.includes(current)) return current;
  if (current && options?.preserveIfUnknown) return current;
  return pickDefaultShippingCountry(allowed);
}

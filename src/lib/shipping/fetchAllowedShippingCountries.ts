import { readGen3ShippingSettings } from "@/lib/shipping/gen3Shipping";
import {
  resolveEffectiveAllowedCountries,
  sanitizeAllowedCountryCodes,
} from "@/config/shippingCountries";

let cached: { configured: string[] | null; fetchedAt: number } | null = null;
const CACHE_MS = 60_000;

export function invalidateAllowedShippingCountriesCache() {
  cached = null;
}

export async function fetchAllowedShippingCountries(): Promise<string[]> {
  if (cached && Date.now() - cached.fetchedAt < CACHE_MS) {
    return resolveEffectiveAllowedCountries(cached.configured);
  }

  try {
    const configured = await fetchConfiguredAllowedShippingCountries();
    cached = { configured, fetchedAt: Date.now() };
    return resolveEffectiveAllowedCountries(configured);
  } catch (error) {
    console.error("Failed to load allowed shipping countries:", error);
    return resolveEffectiveAllowedCountries(null);
  }
}

export async function fetchConfiguredAllowedShippingCountries(): Promise<
  string[] | null
> {
  const { allowed_countries } = await readGen3ShippingSettings();
  const countries = sanitizeAllowedCountryCodes(allowed_countries);
  return countries.length ? countries : null;
}

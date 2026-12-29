import { getCountryName, SHIPPING_COUNTRY_CODE_SET } from "@/config/countries";
import { resolveEffectiveAllowedCountries } from "@/config/shippingCountries";
import { normalizeShippingCountry } from "@/utils/shippingCountry";

export type ShippingTemplateRegion = {
  country: string;
};

export function validateShippingTemplateRegions(
  regions: ShippingTemplateRegion[],
  configuredAllowed: string[] | null,
): string | null {
  const allowedSet = new Set(
    resolveEffectiveAllowedCountries(configuredAllowed).map((code) =>
      normalizeShippingCountry(code),
    ),
  );

  for (const region of regions) {
    if (region.country === "default") continue;
    if (!region.country?.trim()) {
      return "Select a country/region for each shipping region.";
    }
    const normalized = normalizeShippingCountry(region.country);
    if (!SHIPPING_COUNTRY_CODE_SET.has(normalized)) {
      return `Region code "${region.country}" is invalid. Please select again.`;
    }
    if (!allowedSet.has(normalized)) {
      const label = getCountryName(normalized, "en");
      return `"${label} (${normalized})" is not in the allowed shipping countries. Enable it under Delivery → Deliverable countries first.`;
    }
  }

  return null;
}

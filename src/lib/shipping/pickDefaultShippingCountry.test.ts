import { describe, expect, it } from "vitest";
import { getDefaultAllowedCountryCodes } from "@/config/shippingCountries";
import {
  coerceAddressCountry,
  pickDefaultShippingCountry,
} from "./pickDefaultShippingCountry";
import { isShippingCountryAllowed } from "@/config/shippingCountries";

describe("pickDefaultShippingCountry", () => {
  it("uses the first country from the fetched allowlist", () => {
    expect(pickDefaultShippingCountry(["CN", "HK"])).toBe("CN");
    expect(pickDefaultShippingCountry(["HK", "CN"])).toBe("HK");
  });

  it("returns empty when nothing is allowed yet", () => {
    expect(pickDefaultShippingCountry(null)).toBe("");
    expect(pickDefaultShippingCountry([])).toBe("");
  });

  it("does not default to the first catalog country when every country is enabled", () => {
    expect(pickDefaultShippingCountry(getDefaultAllowedCountryCodes())).toBe(
      "",
    );
  });
});

describe("coerceAddressCountry", () => {
  it("keeps a country that is still allowed", () => {
    expect(coerceAddressCountry("HK", ["CN", "HK"])).toBe("HK");
  });

  it("replaces a hardcoded US default when US is not shippable", () => {
    expect(coerceAddressCountry("US", ["CN", "HK"])).toBe("CN");
  });

  it("preserves an existing out-of-list country when editing", () => {
    expect(
      coerceAddressCountry("US", ["CN", "HK"], { preserveIfUnknown: true }),
    ).toBe("US");
  });
});

describe("isShippingCountryAllowed", () => {
  it("rejects a country the admin turned off", () => {
    expect(isShippingCountryAllowed("US", ["CN", "HK"])).toBe(false);
    expect(isShippingCountryAllowed("CN", ["CN", "HK"])).toBe(true);
  });
});

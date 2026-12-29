import { describe, expect, it } from "vitest";
import {
  gen3StripeCurrencyCode,
  gen3StripeMajorUnits,
  gen3StripeMinorUnits,
  parseGen3StripeCurrency,
} from "./gen3Stripe.server";

describe("parseGen3StripeCurrency", () => {
  it("accepts store currencies from order or Stripe values", () => {
    expect(parseGen3StripeCurrency("USD")).toBe("USD");
    expect(parseGen3StripeCurrency("eur")).toBe("EUR");
    expect(parseGen3StripeCurrency(" hkd ")).toBe("HKD");
  });

  it("rejects currencies the store cannot charge", () => {
    expect(parseGen3StripeCurrency("CNY")).toBeNull();
    expect(parseGen3StripeCurrency("")).toBeNull();
    expect(parseGen3StripeCurrency(null)).toBeNull();
  });
});

describe("gen3StripeMinorUnits", () => {
  it("converts two-decimal store amounts for USD, EUR, and HKD", () => {
    expect(gen3StripeMinorUnits("12.30", "USD")).toBe(1230);
    expect(gen3StripeMinorUnits(12.3, "EUR")).toBe(1230);
    expect(gen3StripeMinorUnits("4.00", "HKD")).toBe(400);
  });

  it("enforces Stripe minimums for each store currency", () => {
    expect(gen3StripeMinorUnits("0.49", "USD")).toBeNull();
    expect(gen3StripeMinorUnits("0.50", "USD")).toBe(50);
    expect(gen3StripeMinorUnits("0.50", "EUR")).toBe(50);
    expect(gen3StripeMinorUnits("3.99", "HKD")).toBeNull();
    expect(gen3StripeMinorUnits("4.00", "HKD")).toBe(400);
  });
});

describe("gen3StripeMajorUnits", () => {
  it("restores a two-decimal major amount from Stripe minor units", () => {
    expect(gen3StripeMajorUnits(1230)).toBe("12.30");
    expect(gen3StripeMajorUnits(50)).toBe("0.50");
    expect(gen3StripeCurrencyCode("HKD")).toBe("hkd");
  });
});

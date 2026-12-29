import { describe, expect, it } from "vitest";
import { formatMoney, multiplyMoney, roundMoney, sumMoney } from "./money";

describe("roundMoney", () => {
  it("rounds to two decimal places", () => {
    expect(roundMoney(10.456)).toBe(10.46);
    expect(roundMoney(10.454)).toBe(10.45);
  });

  it("removes floating-point noise", () => {
    expect(roundMoney(696.5999999999999)).toBe(696.6);
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
  });
});

describe("multiplyMoney", () => {
  it("multiplies unit price by quantity and rounds", () => {
    expect(multiplyMoney(19.99, 3)).toBe(59.97);
    expect(multiplyMoney(0.1, 3)).toBe(0.3);
  });
});

describe("sumMoney", () => {
  it("sums amounts and rounds once", () => {
    expect(sumMoney(10.11, 20.22, 30.33)).toBe(60.66);
    expect(sumMoney(0.1, 0.2)).toBe(0.3);
  });

  it("returns 0 for empty input", () => {
    expect(sumMoney()).toBe(0);
  });
});

describe("formatMoney", () => {
  it("prefixes USD with the currency code", () => {
    expect(formatMoney(696.6, "USD", "en-US")).toBe("USD $696.60");
    expect(formatMoney(10, "USD", "en-US")).toBe("USD $10.00");
    expect(formatMoney(0.1 + 0.2, "USD", "en-US")).toBe("USD $0.30");
    expect(formatMoney(1340, "USD", "en")).toBe("USD $1,340.00");
    expect(formatMoney(1340, "USD", "zh-TW")).toBe("USD $1,340.00");
  });

  it("formats EUR and HKD without a redundant USD-style prefix", () => {
    expect(formatMoney(10, "EUR", "en-US")).toMatch(/€|EUR/);
    expect(formatMoney(10, "HKD", "en-US")).toMatch(/HK\$|HKD/);
  });
});

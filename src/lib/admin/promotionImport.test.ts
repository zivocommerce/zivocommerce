import { describe, expect, it } from "vitest";
import {
  filterItemVariantRules,
  filterKnownProductSlugs,
  parseItemVariantRules,
  resolvePromotionWindow,
  variantIdsFromRules,
} from "./promotionImport";

describe("resolvePromotionWindow", () => {
  const now = new Date("2026-08-25T08:00:00.000Z");

  it("uses explicit ISO dates when both are present", () => {
    expect(
      resolvePromotionWindow(
        {
          startDate: "2026-09-01T00:00:00.000Z",
          endDate: "2026-09-30T00:00:00.000Z",
        },
        now,
      ),
    ).toEqual({
      startDate: "2026-09-01T00:00:00.000Z",
      endDate: "2026-09-30T00:00:00.000Z",
    });
  });

  it("defaults to yesterday through +180 days", () => {
    expect(resolvePromotionWindow({}, now)).toEqual({
      startDate: "2026-08-24T08:00:00.000Z",
      endDate: "2027-02-21T08:00:00.000Z",
    });
  });

  it("applies startOffsetDays and endOffsetDays from import time", () => {
    expect(
      resolvePromotionWindow({ startOffsetDays: -1, endOffsetDays: 90 }, now),
    ).toEqual({
      startDate: "2026-08-24T08:00:00.000Z",
      endDate: "2026-11-23T08:00:00.000Z",
    });
  });

  it("returns null when the window is inverted", () => {
    expect(
      resolvePromotionWindow({ startOffsetDays: 10, endOffsetDays: 5 }, now),
    ).toBeNull();
    expect(
      resolvePromotionWindow({
        startDate: "2026-09-30T00:00:00.000Z",
        endDate: "2026-09-01T00:00:00.000Z",
      }),
    ).toBeNull();
  });
});

describe("filterKnownProductSlugs", () => {
  const existing = new Set(["sample-product", "sample-product-b"]);

  it("keeps unique catalog slugs in pack order", () => {
    expect(
      filterKnownProductSlugs(
        [
          "sample-product-b",
          " missing ",
          "sample-product",
          "sample-product-b",
          "sample-product",
        ],
        existing,
      ),
    ).toEqual(["sample-product-b", "sample-product"]);
  });

  it("returns empty for non-arrays", () => {
    expect(filterKnownProductSlugs(undefined, existing)).toEqual([]);
    expect(filterKnownProductSlugs("sample-product", existing)).toEqual([]);
  });
});

describe("item promotion rules", () => {
  it("reads product-wide and SKU rules", () => {
    expect(
      parseItemVariantRules({
        "product:sample-product": {
          discountType: "PERCENTAGE",
          discountValue: 10,
        },
        blue: { discountType: "FIXED_PRICE", discountValue: 70 },
      }),
    ).toEqual({
      "product:sample-product": {
        discountType: "PERCENTAGE",
        discountValue: 10,
      },
      blue: { discountType: "FIXED_PRICE", discountValue: 70 },
    });
  });

  it("rejects campaign-level percentage offers", () => {
    expect(parseItemVariantRules(undefined)).toBeNull();
    expect(
      parseItemVariantRules({
        "product:sample-product": {
          discountType: "PERCENTAGE",
          discountValue: 100,
        },
      }),
    ).toBeNull();
  });

  it("keeps catalog targets and counts covered variants", () => {
    const rules = filterItemVariantRules(
      {
        "product:sample-product": {
          discountType: "PERCENTAGE",
          discountValue: 10,
        },
        missing: { discountType: "FIXED_PRICE", discountValue: 20 },
        blue: { discountType: "FIXED_AMOUNT", discountValue: 5 },
      },
      new Set(["sample-product"]),
      new Set(["blue"]),
    );
    expect(Object.keys(rules).sort()).toEqual([
      "blue",
      "product:sample-product",
    ]);
    expect(
      variantIdsFromRules(
        rules,
        new Map([["sample-product", [{ id: "red" }, { id: "blue" }]]]),
      ).sort(),
    ).toEqual(["blue", "red"]);
  });
});

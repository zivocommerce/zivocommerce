import { describe, expect, it } from "vitest";
import {
  resolveEffectivePrice,
  type PromotionRecord,
} from "./resolveEffectivePrice";
const item: PromotionRecord = {
  id: "sale",
  name: "Sale",
  productSlugs: ["sample-product"],
  discountType: "ITEM_RULES",
  discountValue: 0,
  variantRules: {
    "product:sample-product": { discountType: "PERCENTAGE", discountValue: 20 },
  },
  isActive: true,
  startDate: "2026-01-01",
  endDate: "2026-12-31",
};
const offer: PromotionRecord = {
  ...item,
  id: "fixed",
  discountType: "ITEM_RULES",
  discountValue: 0,
  variantRules: {
    blue: { discountType: "FIXED_PRICE", discountValue: 70 },
  },
  endDate: "9999-12-31T23:59:59Z",
};
function resolve(
  variantId: string | undefined,
  promotions: PromotionRecord[],
  price = 100,
) {
  return resolveEffectivePrice({
    price,
    variantId,
    productSlug: "sample-product",
    at: new Date("2026-05-01"),
    promotions,
  });
}
describe("variant campaigns", () => {
  it("selects the lowest offer without stacking", () => {
    expect(resolve("blue", [item, offer]).effectivePrice).toBe(70);
    expect(
      resolve("blue", [
        offer,
        {
          ...item,
          variantRules: {
            "product:sample-product": {
              discountType: "PERCENTAGE",
              discountValue: 40,
            },
          },
        },
      ]).effectivePrice,
    ).toBe(60);
    expect(resolve("blue", [offer]).appliedPromotion?.endDate).toBeUndefined();
  });
  it("does not leak to other variants or products", () => {
    expect(resolve("red", [item, offer]).effectivePrice).toBe(80);
    expect(resolve(undefined, [offer]).effectivePrice).toBe(100);
    expect(
      resolve("blue", [{ ...offer, productSlugs: ["sample-product-b"] }])
        .effectivePrice,
    ).toBe(100);
  });
  it("honors edits, pause, expiry and base price reductions", () => {
    expect(
      resolve("blue", [
        {
          ...offer,
          variantRules: {
            blue: { discountType: "FIXED_PRICE", discountValue: 65 },
          },
        },
      ]).effectivePrice,
    ).toBe(65);
    for (const change of [
      { isActive: false },
      { endDate: "2026-02-01" },
      { startDate: "2027-01-01" },
    ])
      expect(
        resolve("blue", [{ ...offer, ...change }, item]).effectivePrice,
      ).toBe(80);
    expect(resolve("blue", [offer], 50).effectivePrice).toBe(50);
    expect(resolve("blue", [], 50).effectivePrice).toBe(50);
  });
  it("rounds half cents like PostgreSQL", () =>
    expect(
      resolve(
        "blue",
        [
          {
            ...item,
            variantRules: {
              "product:sample-product": {
                discountType: "PERCENTAGE",
                discountValue: 50,
              },
            },
          },
        ],
        19.99,
      ).effectivePrice,
    ).toBe(10));
});

it("uses one campaign for independent SKU rules and keeps competing offers", () => {
  const campaign: PromotionRecord = {
    ...item,
    id: "default",
    discountType: "VARIANT_RULES",
    discountValue: 0,
    variantRules: {
      blue: { discountType: "PERCENTAGE", discountValue: 25 },
      red: { discountType: "FIXED_PRICE", discountValue: 85 },
    },
  };
  expect(resolve("blue", [campaign, item])).toMatchObject({
    effectivePrice: 75,
    appliedPromotion: {
      id: "default",
      discountType: "PERCENTAGE",
      discountValue: 25,
    },
  });
  expect(resolve("red", [campaign]).effectivePrice).toBe(85);
  expect(resolve("red", [campaign, item]).effectivePrice).toBe(80);
  expect(resolve("green", [campaign]).effectivePrice).toBe(100);
  expect(
    resolve("blue", [{ ...campaign, variantRules: {} }]).effectivePrice,
  ).toBe(100);
});

it("applies product-wide amount off and individual SKU prices in the same campaign", () => {
  const campaign: PromotionRecord = {
    ...item,
    discountType: "ITEM_RULES",
    discountValue: 0,
    productSlugs: ["sample-product", "sample-product-b"],
    variantRules: {
      "product:sample-product": {
        discountType: "FIXED_AMOUNT",
        discountValue: 12.5,
      },
      "sample-product-b-a": { discountType: "FIXED_PRICE", discountValue: 49 },
    },
  };
  expect(resolve("new-sample-product-sku", [campaign]).effectivePrice).toBe(
    87.5,
  );
  expect(resolve("blue", [campaign], 10).effectivePrice).toBe(10);
  const other = (variantId: string) =>
    resolveEffectivePrice({
      productSlug: "sample-product-b",
      variantId,
      price: 75,
      at: new Date("2026-05-01"),
      promotions: [campaign],
    }).effectivePrice;
  expect(other("sample-product-b-a")).toBe(49);
  expect(other("sample-product-b-b")).toBe(75);
});

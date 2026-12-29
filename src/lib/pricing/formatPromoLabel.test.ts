import { describe, expect, it } from "vitest";
import {
  isSiteWideThreshold,
  pickFeaturedThresholdPromotion,
} from "./formatPromoLabel";
import type { PromotionRecord } from "./resolveEffectivePrice";

function promo(
  partial: Partial<PromotionRecord> & Pick<PromotionRecord, "id">,
): PromotionRecord {
  const now = Date.now();
  return {
    name: "Promo",
    productSlugs: [],
    discountType: "FIXED_AMOUNT",
    discountValue: 10,
    minOrderAmount: 100,
    startDate: new Date(now - 60_000).toISOString(),
    endDate: new Date(now + 86_400_000).toISOString(),
    isActive: true,
    priority: 0,
    promotionType: "ORDER_THRESHOLD",
    ...partial,
  };
}

describe("pickFeaturedThresholdPromotion", () => {
  it("returns null when no threshold promos", () => {
    expect(
      pickFeaturedThresholdPromotion([
        promo({ id: "item", promotionType: "ITEM_PERCENTAGE" }),
      ]),
    ).toBeNull();
  });

  it("prefers site-wide over scoped", () => {
    const featured = pickFeaturedThresholdPromotion([
      promo({
        id: "scoped",
        productSlugs: ["a"],
        priority: 99,
      }),
      promo({
        id: "site",
        productSlugs: [],
        priority: 0,
      }),
    ]);
    expect(featured?.id).toBe("site");
  });

  it("breaks ties with priority among site-wide", () => {
    const featured = pickFeaturedThresholdPromotion([
      promo({ id: "low", priority: 1 }),
      promo({ id: "high", priority: 5 }),
    ]);
    expect(featured?.id).toBe("high");
  });
});

describe("isSiteWideThreshold", () => {
  it("treats empty productSlugs as site-wide", () => {
    expect(isSiteWideThreshold({ productSlugs: [] })).toBe(true);
    expect(isSiteWideThreshold({ productSlugs: ["x"] })).toBe(false);
  });
});

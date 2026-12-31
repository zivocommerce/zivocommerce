import { expect, it } from "vitest";
import { quoteCartShipping } from "./shippingCalculator";
import { formatMoney } from "./money";
import { resolveBestThresholdDiscount } from "@/lib/kit/resolveOrderDiscounts";

function line(price: number, id = "standard") {
  return {
    quantity: 1,
    variant: {
      price,
      shippingTemplate: {
        id,
        type: "fixed",
        config: {
          US: {
            options: [
              { name: "Standard", basePrice: 12, freeShippingAmount: 200 },
              { name: "Express", basePrice: 28, freeShippingAmount: null },
            ],
          },
        },
      },
    },
  };
}
it("combines different SKUs only within one template and applies the selected service", () => {
  const items = [line(129), line(129)];
  expect(quoteCartShipping(items, "US").total).toBe(0);
  expect(quoteCartShipping(items, "US").groups[0]?.options[0]?.listFee).toBe(
    12,
  );
  expect(quoteCartShipping(items, "US", { standard: 1 }).total).toBe(28);
  expect(quoteCartShipping([line(129), line(129, "second")], "US").total).toBe(
    24,
  );
  expect(
    quoteCartShipping([line(129), line(129), line(30, "second")], "US").total,
  ).toBe(12);
});
it("uses the inclusive free-shipping boundary after SKU discounts", () => {
  expect(quoteCartShipping([line(99.99), line(100.01)], "US").total).toBe(0);
  const discounted = line(120);
  expect(
    quoteCartShipping(
      [
        line(100),
        { ...discounted, variant: { ...discounted.variant, salePrice: 99.99 } },
      ],
      "US",
    ).total,
  ).toBe(12);
});
it.each([
  [2.01, 50, 1.01],
  [4.02, 25, 1.01],
  [1.15, 50, 0.58],
  [2.0, 50, 1],
])(
  "rounds the discount on %s at %s percent like PostgreSQL",
  (subtotal, discountValue, expected) => {
    const result = resolveBestThresholdDiscount({
      subtotal,
      lines: [{ productSlug: "p1", subtotal }],
      at: new Date("2026-06-01"),
      promotions: [
        {
          name: "P1",
          promotionType: "ORDER_THRESHOLD",
          productSlugs: [],
          discountType: "PERCENTAGE",
          discountValue,
          isActive: true,
          startDate: "2026-01-01",
          endDate: "2026-12-31",
        },
      ],
    });
    expect(result.amount).toBe(expected);
  },
);
it.each(["en", "cn", "jp", "kr"])(
  "keeps the selected currency in %s",
  (locale) => {
    expect(formatMoney(1234.5, "USD", locale)).toBe("USD $1,234.50");
    expect(formatMoney(1234.5, "EUR", locale)).toBe("€1,234.50");
    expect(formatMoney(1234.5, "HKD", locale)).toBe("HK$1,234.50");
  },
);

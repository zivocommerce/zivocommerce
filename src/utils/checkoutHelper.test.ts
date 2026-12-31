import { expect, it } from "vitest";
import { reconcileCheckoutItems, type CheckoutItem } from "./checkoutHelper";

const selected: CheckoutItem[] = [
  {
    id: "line",
    productSlug: "ring",
    variantId: "a",
    quantity: 1,
    product: { name: "Ring" },
    variant: { price: 10, salePrice: null, attributes: {} },
  },
];

it("uses merged member quantities without adding unselected lines", () => {
  expect(
    reconcileCheckoutItems(selected, [
      { variantId: "b", quantity: 1 },
      { variantId: "a", quantity: 3 },
    ]),
  ).toEqual([{ ...selected[0], quantity: 3 }]);
  expect(selected[0].quantity).toBe(1);
});

it("requires cart review if any selected variant is missing", () => {
  expect(
    reconcileCheckoutItems(selected, [{ variantId: "b", quantity: 1 }]),
  ).toBeNull();
});

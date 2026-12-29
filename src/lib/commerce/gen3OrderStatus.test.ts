import { describe, expect, it } from "vitest";
import { customerOrderStatus } from "./gen3OrderStatus";

describe("customer order status", () => {
  it.each(["PENDING_PAYMENT", "CANCELLED", "EXPIRED"] as const)(
    "keeps the payment outcome %s visible",
    (payment) => {
      expect(customerOrderStatus(payment, "UNFULFILLED")).toBe(payment);
    },
  );

  it.each([
    ["UNFULFILLED", "PROCESSING"],
    ["READY_FOR_PICKUP", "READY_FOR_PICKUP"],
    ["PARTIALLY_SHIPPED", "PARTIALLY_SHIPPED"],
    ["SHIPPED", "SHIPPED"],
    ["FULFILLED", "DELIVERED"],
  ] as const)(
    "maps paid orders with %s fulfillment to %s",
    (fulfillment, status) => {
      expect(customerOrderStatus("PAID", fulfillment)).toBe(status);
    },
  );
});

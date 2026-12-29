import type { Gen3FulfillmentStatus } from "@/lib/commerce/gen3OrderStatus";

/** Matches public.request_commerce_return: delivery time, else shipment time. */
export function returnWindowStart(order: {
  fulfillment_status: Gen3FulfillmentStatus;
  fulfilled_at: string | null;
  shipped_at: string | null;
}): string | null {
  switch (order.fulfillment_status) {
    case "FULFILLED":
      return order.fulfilled_at;
    case "SHIPPED":
    case "PARTIALLY_SHIPPED":
      return order.shipped_at;
    default:
      return null;
  }
}

export function isReturnWindowOpen(
  start: string,
  windowDays: number,
  now = Date.now(),
): boolean {
  return now <= Date.parse(start) + windowDays * 86_400_000;
}

export function returnableQuantity(
  fulfillment: Gen3FulfillmentStatus,
  item: { quantity: number; shipped_quantity?: number | null },
): number {
  if (fulfillment !== "PARTIALLY_SHIPPED") return item.quantity;
  return Math.min(item.quantity, item.shipped_quantity ?? 0);
}

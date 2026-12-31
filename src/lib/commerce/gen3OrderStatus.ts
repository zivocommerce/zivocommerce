import type { OrderStatus } from "@/config/orderStatus";

export type Gen3PaymentStatus =
  | "PENDING_PAYMENT"
  | "PAID"
  | "CANCELLED"
  | "EXPIRED";
export type Gen3FulfillmentStatus =
  | "UNFULFILLED"
  | "PARTIALLY_SHIPPED"
  | "SHIPPED"
  | "READY_FOR_PICKUP"
  | "FULFILLED";

export const GEN3_PAYMENT_STATUSES = [
  "PENDING_PAYMENT",
  "PAID",
  "CANCELLED",
  "EXPIRED",
] as const;
export const GEN3_FULFILLMENT_LABELS = {
  UNFULFILLED: "Awaiting fulfillment",
  PARTIALLY_SHIPPED: "Partially shipped",
  SHIPPED: "Shipped",
  READY_FOR_PICKUP: "Ready for pickup",
  FULFILLED: "Fulfilled",
} satisfies Record<Gen3FulfillmentStatus, string>;

export type Gen3Shipment = {
  last_notified_at?: string | null;
  id: string;
  carrier: string;
  tracking_number: string;
  shipped_at: string;
  commerce_shipment_items: Array<{ variant_id: string; quantity: number }>;
};

/** Map Gen 3 payment and fulfillment to the existing customer order tabs. */
export function customerOrderStatus(
  payment: Gen3PaymentStatus,
  fulfillment: Gen3FulfillmentStatus,
): OrderStatus | "EXPIRED" | "READY_FOR_PICKUP" {
  if (payment !== "PAID") return payment;

  switch (fulfillment) {
    case "UNFULFILLED":
      return "PROCESSING";
    case "READY_FOR_PICKUP":
      return "READY_FOR_PICKUP";
    case "PARTIALLY_SHIPPED":
      return "PARTIALLY_SHIPPED";
    case "SHIPPED":
      return "SHIPPED";
    case "FULFILLED":
      return "DELIVERED";
  }
}

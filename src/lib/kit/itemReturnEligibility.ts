export const SHIPPED_ORDER_STATUSES = [
  "SHIPPED",
  "PARTIALLY_SHIPPED",
  "DELIVERED",
  "COMPLETED",
] as const;

const FULLY_SHIPPED_ORDER_STATUSES = [
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
] as const;

type OrderItemRef = {
  id: string;
  shippedQuantity?: number | null;
};

/**
 * A line is shipped when it has shipped qty, appears on a shipment,
 * or the whole order is fully shipped (admin/status sync without per-line qty).
 * PARTIALLY_SHIPPED only counts lines with qty or shipment rows — avoids
 * marking unshipped lines as shipped on partial fulfillment.
 */
export function isOrderItemConsideredShipped(
  order: { status: string },
  orderItem: OrderItemRef,
  shipmentItems: Array<{ orderItemId: string }> = [],
): boolean {
  if ((orderItem.shippedQuantity ?? 0) > 0) {
    return true;
  }

  if (shipmentItems.some((item) => item.orderItemId === orderItem.id)) {
    return true;
  }

  if (
    FULLY_SHIPPED_ORDER_STATUSES.includes(
      order.status as (typeof FULLY_SHIPPED_ORDER_STATUSES)[number],
    )
  ) {
    return true;
  }

  return false;
}

export function resolveItemDeliveryDate(
  orderItemId: string,
  shipments: Array<{
    id: string;
    status?: string;
    deliveredAt?: string;
    shippedAt?: string;
    updatedAt?: string;
  }>,
  shipmentItems: Array<{ shipmentId: string; orderItemId: string }>,
  order: {
    status: string;
    completedAt?: string | null;
    updatedAt?: string;
  },
  orderItem: OrderItemRef,
): string | undefined {
  const shipmentIds = new Set(
    shipmentItems
      .filter((item) => item.orderItemId === orderItemId)
      .map((item) => item.shipmentId),
  );

  let latestDelivered: string | undefined;
  let latestShipped: string | undefined;

  for (const shipment of shipments) {
    if (!shipmentIds.has(shipment.id)) continue;

    const delivered =
      shipment.deliveredAt ??
      (shipment.status === "DELIVERED"
        ? (shipment.updatedAt ?? shipment.shippedAt)
        : undefined);
    if (delivered && (!latestDelivered || delivered > latestDelivered)) {
      latestDelivered = delivered;
    }

    const shipped =
      shipment.shippedAt ??
      (shipment.status && shipment.status !== "DELIVERED"
        ? shipment.updatedAt
        : undefined);
    if (shipped && (!latestShipped || shipped > latestShipped)) {
      latestShipped = shipped;
    }
  }

  if (latestDelivered) return latestDelivered;
  if (latestShipped) return latestShipped;

  if (!isOrderItemConsideredShipped(order, orderItem, shipmentItems)) {
    return undefined;
  }

  if (order.status === "DELIVERED" || order.status === "COMPLETED") {
    return order.completedAt ?? order.updatedAt;
  }

  if (
    FULLY_SHIPPED_ORDER_STATUSES.includes(
      order.status as (typeof FULLY_SHIPPED_ORDER_STATUSES)[number],
    )
  ) {
    return order.updatedAt;
  }

  return undefined;
}

export function isWithinReturnWindow(
  deliveryDate: string | undefined,
  windowDays: number,
  now = new Date(),
): boolean {
  if (!deliveryDate) return false;
  const deadline = new Date(deliveryDate);
  deadline.setDate(deadline.getDate() + windowDays);
  return now <= deadline;
}

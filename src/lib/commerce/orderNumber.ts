export function publicOrderNumber(
  order:
    | {
        order_number?: string | null;
        orderNumber?: string | null;
        id?: string | null;
      }
    | null
    | undefined,
): string {
  const value = order?.order_number?.trim() || order?.orderNumber?.trim();
  if (value) return value;
  return order?.id?.trim() || "";
}

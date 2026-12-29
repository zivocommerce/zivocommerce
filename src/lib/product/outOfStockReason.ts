/** Structured out-of-stock reason codes on ProductVariant.outOfStockReason */
export const OUT_OF_STOCK_REASONS = [
  "SEASONAL",
  "RESTOCKING_SOON",
  "NO_CAPACITY",
  "DISCONTINUED",
  "OTHER",
] as const;

export type OutOfStockReason = (typeof OUT_OF_STOCK_REASONS)[number];

/** Reasons that may show a future "notify me when back in stock" CTA */
export const RESTOCK_NOTIFY_ALLOWED_REASONS: ReadonlySet<OutOfStockReason> =
  new Set(["SEASONAL", "RESTOCKING_SOON", "OTHER"]);

export function isOutOfStockReason(value: unknown): value is OutOfStockReason {
  return (
    typeof value === "string" &&
    (OUT_OF_STOCK_REASONS as readonly string[]).includes(value)
  );
}

export function allowsRestockNotify(
  reason: string | null | undefined,
): boolean {
  return (
    isOutOfStockReason(reason) && RESTOCK_NOTIFY_ALLOWED_REASONS.has(reason)
  );
}

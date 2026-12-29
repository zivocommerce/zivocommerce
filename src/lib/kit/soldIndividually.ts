/** True only when the variant flag is explicitly on. */
export function isSoldIndividually(value: unknown): boolean {
  return value === true;
}

/**
 * Units of one variant allowed in a single order.
 * Stock still caps the line. A later order can buy the variant again.
 */
export function maxQuantityPerOrder(
  soldIndividually: unknown,
  stock: number,
): number {
  const available = Number.isFinite(stock) ? Math.max(0, Math.trunc(stock)) : 0;
  if (!isSoldIndividually(soldIndividually)) return available;
  return Math.min(1, available);
}

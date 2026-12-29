/** Effective buy price for a variant that already has numeric prices. */
export function variantEffectivePrice(variant: {
  price: number;
  salePrice?: number;
}): number {
  if (
    variant.salePrice != null &&
    variant.salePrice > 0 &&
    variant.salePrice < variant.price
  ) {
    return variant.salePrice;
  }
  return variant.price;
}

/**
 * Prefer the cheapest in-stock variant; if none are in stock, cheapest overall.
 */
export function pickCheapestVariant<
  T extends { stock: number; price: number; salePrice?: number },
>(variants: T[]): T | undefined {
  if (!variants.length) return undefined;
  const inStock = variants.filter((v) => (v.stock || 0) > 0);
  const pool = inStock.length > 0 ? inStock : variants;
  // Match parseProductData: effective price first, then list price tie-break.
  return [...pool].sort(
    (a, b) =>
      variantEffectivePrice(a) - variantEffectivePrice(b) || a.price - b.price,
  )[0];
}

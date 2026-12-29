/** UI key for owner-scoped product/variant rows (cart, wishlist). */
export function productVariantKey(productSlug: string, variantId: string) {
  return `${productSlug}::${variantId}`;
}

export function cartItemKey(
  owner: string,
  productSlug: string,
  variantId: string,
) {
  return `${owner}::${productSlug}::${variantId}`;
}

export function cartItemIdentifiers(
  owner: string,
  productSlug: string,
  variantId: string,
) {
  return { owner, productSlug, variantId };
}

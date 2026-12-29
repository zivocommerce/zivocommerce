import type { ProductDisplay } from "@/utils/productHelper";

export type HomeProductShelfInput = Pick<
  ProductDisplay,
  "slug" | "price" | "salePrice" | "stock" | "sortOrder"
>;

export type HomeProductShelves<T extends HomeProductShelfInput> = {
  featured: T[];
  sale: T[];
};

export function isHomeProductOnSale(
  product: Pick<ProductDisplay, "price" | "salePrice">,
): boolean {
  return product.salePrice != null && product.salePrice < product.price;
}

/** In-stock first, then higher `sortOrder`, then slug. */
export function compareHomeProductMerch(
  a: HomeProductShelfInput,
  b: HomeProductShelfInput,
): number {
  const aOut = (a.stock ?? 0) <= 0 ? 1 : 0;
  const bOut = (b.stock ?? 0) <= 0 ? 1 : 0;
  if (aOut !== bOut) return aOut - bOut;
  const sortDelta = (b.sortOrder ?? 0) - (a.sortOrder ?? 0);
  if (sortDelta !== 0) return sortDelta;
  return a.slug.localeCompare(b.slug);
}

/**
 * Homepage product rails from the buyer's own catalog.
 *
 * Featured always uses published products (sortOrder). Sale is optional and
 * only renders when enough items are actually discounted — never depends on
 * a store-specific tag. When the sale tab shows, those slugs are omitted from
 * featured so the two lists stay distinct; if that would empty featured, keep
 * the default rail even if it overlaps.
 */
export function buildHomeProductShelves<T extends HomeProductShelfInput>(
  products: T[],
  options?: {
    featuredLimit?: number;
    saleLimit?: number;
    saleMin?: number;
  },
): HomeProductShelves<T> {
  const featuredLimit = options?.featuredLimit ?? 8;
  const saleLimit = options?.saleLimit ?? 8;
  const saleMin = options?.saleMin ?? 2;

  const saleCandidates = products.filter(isHomeProductOnSale);
  const showSale = saleCandidates.length >= saleMin;
  const saleSlugs = new Set(saleCandidates.map((product) => product.slug));

  let featuredPool = showSale
    ? products.filter((product) => !saleSlugs.has(product.slug))
    : products;
  if (featuredPool.length === 0) {
    featuredPool = products;
  }

  return {
    featured: [...featuredPool]
      .sort(compareHomeProductMerch)
      .slice(0, featuredLimit),
    sale: showSale
      ? [...saleCandidates].sort(compareHomeProductMerch).slice(0, saleLimit)
      : [],
  };
}

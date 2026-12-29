/** Next.js fetch cache tags for storefront data. */
export const CACHE_TAGS = {
  products: "products",
  product: (slug: string) => `product-${slug}`,
  categories: "categories",
  category: (slug: string) => `category-${slug}`,
  brands: "brands",
  brand: (slug: string) => `brand-${slug}`,
  tags: "tags",
  tag: (slug: string) => `tag-${slug}`,
  blog: "blog",
  home: "home",
  siteContent: "site-content",
  promotions: "promotions",
  search: "search",
} as const;

export type StorefrontScope =
  | "site"
  | "products"
  | "product"
  | "categories"
  | "category"
  | "brands"
  | "brand"
  | "tags"
  | "tag"
  | "blog"
  | "banners"
  | "promotions"
  | "home";

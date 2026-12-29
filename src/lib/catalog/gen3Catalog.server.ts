import { catalogBackendConfigured, catalogDataApi } from "./gen3DataApi";

type Localized = Record<string, string>;

export type CatalogProduct = {
  slug: string;
  name: Localized;
  description: Localized | null;
  detail_content: Localized | null;
  specifications: Record<string, unknown> | null;
  seo_title: Localized | null;
  seo_description: Localized | null;
  brand_slug: string | null;
  category_slug: string | null;
  image_keys: string[];
  fulfillment_type: string;
  currency: string;
  has_variants: boolean;
  sale_start_at: string | null;
  sort_order: number;
  updated_at: string;
  brand: { slug: string; name: Localized; logo: string | null } | null;
  category: { slug: string; name: Localized } | null;
  variants: CatalogVariant[];
  tags: Array<{
    tag: { slug: string; name: Localized; color: string | null } | null;
  }>;
};

export type CatalogVariant = {
  id: string;
  sku: string;
  price: number;
  stock: number;
  attributes: Record<string, Record<string, string>>;
  image_keys: string[];
  sold_individually: boolean;
  out_of_stock_reason: string | null;
  out_of_stock_message: Localized | null;
  external_link: string | null;
};

type CatalogSearchEntry = Pick<
  CatalogProduct,
  "slug" | "name" | "description" | "tags"
>;

const PAGE_SIZE = 50;
const TAGS_SELECTION =
  "tags:catalog_product_tags(tag:catalog_tags(slug,name,color))";

type CatalogPage = {
  slug?: string;
  slugs?: string[];
  offset?: number;
  related?: {
    field: "category_slug" | "brand_slug" | "tag_slug";
    slug: string;
  };
};

export async function requestCatalogPage({
  slug,
  slugs,
  offset = 0,
  related,
}: CatalogPage = {}) {
  const query = new URLSearchParams({
    select: [
      "slug,name,description,detail_content,specifications,seo_title,seo_description",
      "brand_slug,category_slug,image_keys,fulfillment_type,currency,has_variants",
      "sale_start_at,sort_order,updated_at",
      "brand:catalog_brands(slug,name,logo)",
      "category:catalog_categories(slug,name)",
      "variants:catalog_variants(id,sku,price,stock,attributes,image_keys,sold_individually,out_of_stock_reason,out_of_stock_message,external_link)",
      TAGS_SELECTION,
    ].join(","),
    is_published: "eq.true",
    order: "sort_order.desc,slug.asc",
    "variants.order": "sort_order.asc,id.asc",
    limit: String(slug === undefined ? PAGE_SIZE : 1),
  });
  if (slug === undefined) query.set("offset", String(offset));
  else query.set("slug", `eq.${slug}`);
  if (slugs?.length) {
    query.set(
      "slug",
      `in.(${slugs.map((value) => '"' + value.replace(/[\\"]/g, "\\$&") + '"').join(",")})`,
    );
  }
  if (related?.field === "tag_slug") {
    query.set(
      "select",
      query.get("select") + ",matching_tags:catalog_product_tags!inner()",
    );
    query.set("matching_tags.tag_slug", `eq.${related.slug}`);
  } else if (related) {
    query.set(related.field, `eq.${related.slug}`);
  }

  return catalogDataApi("catalog_products", { query });
}

export async function readCatalogPage(
  options: CatalogPage,
): Promise<CatalogProduct[]> {
  if (!catalogBackendConfigured()) return [];
  const response = await requestCatalogPage(options);
  if (!response.ok)
    throw new Error(`Catalog read failed (HTTP ${response.status})`);
  return response.json();
}

export async function listGen3Catalog(
  related?: CatalogPage["related"],
): Promise<CatalogProduct[]> {
  const products: CatalogProduct[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await readCatalogPage({ offset, related });
    products.push(...page);
    if (page.length < PAGE_SIZE) return products;
  }
}

export async function getGen3CatalogProduct(
  slug: string,
): Promise<CatalogProduct | null> {
  const [product] = await readCatalogPage({ slug });
  return product ?? null;
}

export async function listCatalogSearchEntries(): Promise<
  CatalogSearchEntry[]
> {
  if (!catalogBackendConfigured()) return [];
  const entries: CatalogSearchEntry[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const query = new URLSearchParams({
      select: "slug,name,description," + TAGS_SELECTION,
      is_published: "eq.true",
      order: "slug.asc",
      offset: String(offset),
      limit: String(PAGE_SIZE),
    });
    const response = await catalogDataApi("catalog_products", { query });
    if (!response.ok)
      throw new Error(`Catalog search failed (HTTP ${response.status})`);
    const page: CatalogSearchEntry[] = await response.json();
    entries.push(...page);
    if (page.length < PAGE_SIZE) return entries;
  }
}

export async function getGen3CatalogProductsBySlugs(
  slugs: string[],
): Promise<CatalogProduct[]> {
  const products = new Map<string, CatalogProduct>();
  const chunkSize = 20;
  for (let i = 0; i < slugs.length; i += chunkSize) {
    const page = await readCatalogPage({
      slugs: slugs.slice(i, i + chunkSize),
    });
    for (const product of page) products.set(product.slug, product);
  }
  return slugs.flatMap((slug) => {
    const product = products.get(slug);
    return product ? [product] : [];
  });
}

import { requireRichText } from "../richText/policy";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

type Localized = Record<string, string>;
type ProductRecord = {
  slug: string;
  currency: string;
  name: Localized;
  description: Localized | null;
  imageKeys: string[];
  categorySlug: string | null;
  brandSlug: string | null;
  sortOrder: number;
  hasVariants: boolean;
  isPublished: boolean;
  fulfillmentType: string;
  saleStartAt: string | null;
  specifications: Record<string, unknown> | null;
  detailContent: Localized | null;
  seoTitle: Localized | null;
  seoDescription: Localized | null;
  updatedAt: string;
};
type ProductSettings = {
  weight: number | null;
  dimensions: { length?: number; width?: number; height?: number } | null;
  referralCommissionRate: number | null;
  referralCommissionExcluded: boolean;
};
type Variant = {
  id: string;
  sku: string;
  variantName: string | null;
  price: number;
  stock: number;
  attributes: unknown;
  imageKeys: string[];
  soldIndividually: boolean;
  outOfStockReason: string | null;
  outOfStockMessage: Localized | null;
  externalLink: string | null;
};

const PRODUCT_FIELDS =
  "slug,currency,name,description,imageKeys:image_keys,categorySlug:category_slug,brandSlug:brand_slug,sortOrder:sort_order,hasVariants:has_variants,isPublished:is_published,fulfillmentType:fulfillment_type,saleStartAt:sale_start_at,specifications,detailContent:detail_content,seoTitle:seo_title,seoDescription:seo_description,updatedAt:updated_at";
const VARIANT_FIELDS =
  "id,sku,variantName:variant_name,price,stock,attributes,imageKeys:image_keys,soldIndividually:sold_individually,outOfStockReason:out_of_stock_reason,outOfStockMessage:out_of_stock_message,externalLink:external_link";
const IMPORT_VARIANT_FIELDS = `${VARIANT_FIELDS},isActive:is_active,productSlug:product_slug`;

export type AdminImportVariant = Variant & {
  isActive: boolean;
  productSlug: string;
};
const SETTINGS_FIELDS =
  "weight,dimensions,referralCommissionRate:referral_commission_rate,referralCommissionExcluded:referral_commission_excluded";

export async function productSlugExists(slug: string) {
  const { data, error } = await getGen3BrowserClient()
    .from("catalog_products")
    .select("slug")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data !== null;
}

export async function getAdminProduct(slug: string) {
  const client = getGen3BrowserClient();
  const [product, settings] = await Promise.all([
    client
      .from("catalog_products")
      .select(PRODUCT_FIELDS)
      .eq("slug", slug)
      .is("archived_at", null)
      .maybeSingle()
      .overrideTypes<ProductRecord | null, { merge: false }>(),
    client
      .from("catalog_product_settings")
      .select(SETTINGS_FIELDS)
      .eq("product_slug", slug)
      .maybeSingle()
      .overrideTypes<ProductSettings | null, { merge: false }>(),
  ]);
  if (product.error) throw product.error;
  if (settings.error) throw settings.error;
  if (!product.data) return null;
  return { ...product.data, ...settings.data };
}

export async function getAdminProductRelations(slug: string) {
  const client = getGen3BrowserClient();
  const variants: Variant[] = [];
  const tagSlugs: string[] = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const [variantPage, tagPage] = await Promise.all([
      client
        .from("catalog_variants")
        .select(VARIANT_FIELDS)
        .eq("product_slug", slug)
        .eq("is_active", true)
        .order("sort_order")
        .order("id")
        .range(offset, offset + size - 1)
        .overrideTypes<Variant[], { merge: false }>(),
      client
        .from("catalog_product_tags")
        .select("tag_slug")
        .eq("product_slug", slug)
        .order("tag_slug")
        .range(offset, offset + size - 1),
    ]);
    if (variantPage.error) throw variantPage.error;
    if (tagPage.error) throw tagPage.error;
    variants.push(...variantPage.data);
    tagSlugs.push(...tagPage.data.map(({ tag_slug }) => String(tag_slug)));
    if (variantPage.data.length < size && tagPage.data.length < size)
      return { variants, tagSlugs };
  }
}

/** All variants for a product, including inactive SKUs that still occupy the unique key. */
export async function getAdminProductVariantsForImport(slug: string) {
  const client = getGen3BrowserClient();
  const variants: AdminImportVariant[] = [];
  const tagSlugs: string[] = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const [variantPage, tagPage] = await Promise.all([
      client
        .from("catalog_variants")
        .select(IMPORT_VARIANT_FIELDS)
        .eq("product_slug", slug)
        .order("sort_order")
        .order("id")
        .range(offset, offset + size - 1)
        .overrideTypes<AdminImportVariant[], { merge: false }>(),
      client
        .from("catalog_product_tags")
        .select("tag_slug")
        .eq("product_slug", slug)
        .order("tag_slug")
        .range(offset, offset + size - 1),
    ]);
    if (variantPage.error) throw variantPage.error;
    if (tagPage.error) throw tagPage.error;
    variants.push(...variantPage.data);
    tagSlugs.push(...tagPage.data.map(({ tag_slug }) => String(tag_slug)));
    if (variantPage.data.length < size && tagPage.data.length < size)
      return { variants, tagSlugs };
  }
}

export async function findAdminVariantOwnerBySku(sku: string) {
  const { data, error } = await getGen3BrowserClient()
    .from("catalog_variants")
    .select("id,sku,productSlug:product_slug,isActive:is_active")
    .eq("sku", sku)
    .maybeSingle()
    .overrideTypes<
      {
        id: string;
        sku: string;
        productSlug: string;
        isActive: boolean;
      } | null,
      { merge: false }
    >();
  if (error) throw error;
  return data;
}

export type AdminTaxonomyOption = { slug: string; name: Localized };
export async function getAdminTaxonomyOptions(
  resource: "catalog_categories" | "catalog_brands" | "catalog_tags",
) {
  const options: AdminTaxonomyOption[] = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await getGen3BrowserClient()
      .from(resource)
      .select("slug,name")
      .order("sort_order", { ascending: false })
      .order("slug")
      .range(offset, offset + size - 1)
      .overrideTypes<AdminTaxonomyOption[], { merge: false }>();
    if (error) throw error;
    options.push(...data);
    if (data.length < size) return options;
  }
}

type ProductIndex = Pick<
  ProductRecord,
  | "slug"
  | "currency"
  | "name"
  | "imageKeys"
  | "categorySlug"
  | "brandSlug"
  | "isPublished"
  | "saleStartAt"
>;
type VariantPrice = Pick<
  Variant,
  "variantName" | "attributes" | "sku" | "id" | "stock" | "price"
>;

export async function listAdminProductIndex() {
  const rows: ProductIndex[] = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await getGen3BrowserClient()
      .from("catalog_products")
      .select(
        "slug,currency,name,imageKeys:image_keys,categorySlug:category_slug,brandSlug:brand_slug,isPublished:is_published,saleStartAt:sale_start_at",
      )
      .is("archived_at", null)
      .order("slug")
      .range(offset, offset + size - 1)
      .overrideTypes<ProductIndex[], { merge: false }>();
    if (error) throw error;
    rows.push(...data);
    if (data.length < size) return rows;
  }
}

export async function loadAdminVariantPrices(slugs: string[]) {
  const prices = new Map<
    string,
    Array<
      Omit<VariantPrice, "price"> & {
        price: string;
      }
    >
  >();
  for (const slug of slugs) prices.set(slug, []);
  const client = getGen3BrowserClient();
  const size = 100;
  for (let start = 0; start < slugs.length; start += 20) {
    for (let offset = 0; ; offset += size) {
      const { data, error } = await client
        .from("catalog_variants")
        .select(
          "product_slug,id,sku,variantName:variant_name,attributes,stock,price",
        )
        .in("product_slug", slugs.slice(start, start + 20))
        .eq("is_active", true)
        .order("product_slug")
        .order("sort_order")
        .order("id")
        .range(offset, offset + size - 1)
        .overrideTypes<
          Array<VariantPrice & { product_slug: string }>,
          { merge: false }
        >();
      if (error) throw error;
      for (const row of data) {
        prices.get(row.product_slug)?.push({
          id: row.id,
          sku: row.sku,
          variantName: row.variantName,
          attributes: row.attributes,
          stock: row.stock,
          price: String(row.price),
        });
      }
      if (data.length < size) break;
    }
  }
  return prices;
}

export type QuickVariantEdit = {
  id: string;
  price: string;
  stock: number | null;
  expected_stock: number | null;
  sold_individually: boolean;
  out_of_stock_reason: string | null;
  out_of_stock_message: Record<string, string> | null;
};

export async function quickEditAdminVariants(
  slug: string,
  edits: QuickVariantEdit[],
) {
  const { data, error } = await getGen3BrowserClient().rpc(
    "quick_edit_catalog_variants",
    {
      target_slug: slug,
      edits,
    },
  );
  if (error || data !== true)
    throw error ?? new Error("Product is no longer available");
}

export async function archiveAdminProduct(slug: string) {
  const { data, error } = await getGen3BrowserClient().rpc(
    "archive_catalog_product",
    { target_slug: slug },
  );
  if (error || data !== true) throw error ?? new Error("Product not found");
}

export async function updateAdminProductLocalizedFields(
  slug: string,
  fields: {
    name: Record<string, unknown>;
    description: Record<string, unknown> | null;
    detailContent: Record<string, unknown> | null;
    specifications: Record<string, unknown> | null;
    seoTitle: Record<string, unknown> | null;
    seoDescription: Record<string, unknown> | null;
  },
) {
  const detailContent = requireRichText(fields.detailContent);
  const { error } = await getGen3BrowserClient()
    .from("catalog_products")
    .update({
      name: fields.name,
      description: fields.description,
      detail_content: detailContent,
      specifications: fields.specifications,
      seo_title: fields.seoTitle,
      seo_description: fields.seoDescription,
    })
    .eq("slug", slug)
    .is("archived_at", null)
    .select("slug")
    .single();
  if (error) throw error;
}

export async function updateAdminVariantLocalizedFields(
  id: string,
  fields: {
    attributes: unknown;
    outOfStockMessage: Record<string, unknown> | null;
  },
) {
  const { error } = await getGen3BrowserClient()
    .from("catalog_variants")
    .update({
      attributes: fields.attributes,
      out_of_stock_message: fields.outOfStockMessage,
    })
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw error;
}

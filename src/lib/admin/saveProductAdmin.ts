import { requireRichText } from "../richText/policy";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { sanitizeExternalLink } from "@/config/fulfillment";

export type SaveProductMode = "create" | "update";

export type SaveProductAdminProduct = {
  slug: string;
  name: string;
  description?: string | null;
  imageKeys?: string[] | null;
  categorySlug?: string | null;
  brandSlug?: string | null;
  hasVariants?: boolean | null;
  isPublished?: boolean | null;
  fulfillmentType?: string | null;
  saleStartAt?: string | null;
  sortOrder?: number | null;
  specifications?: string | null;
  detailContent?: string | null;
  weight?: number | null;
  dimensions?: string | null;
  currency?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  referralCommissionRate?: number | null;
  referralCommissionExcluded?: boolean | null;
};

export type SaveProductAdminVariant = {
  id?: string | null;
  sku: string;
  variantName?: string;
  price: string;
  importOffer?: number;
  stock?: number | null;
  soldIndividually?: boolean | null;
  outOfStockReason?: string | null;
  outOfStockMessage?: string | null;
  attributes: string;
  imageKeys?: string[] | null;
  isActive?: boolean | null;
  externalLink?: string | null;
};

export type SaveProductAdminInput = {
  mode: SaveProductMode;
  product: SaveProductAdminProduct;
  variants: SaveProductAdminVariant[];
  tagSlugs?: string[];
};

export type SaveProductAdminResult =
  | { success: true; slug: string; variantIds: string[] }
  | { success: false; code: string; message: string };

function jsonOrNull(value?: string | null) {
  return value ? JSON.parse(value) : null;
}

export async function saveProductAdmin(
  input: SaveProductAdminInput,
  shippingTemplateId?: string,
): Promise<SaveProductAdminResult> {
  const product = input.product;
  const detailContent = jsonOrNull(product.detailContent);
  requireRichText(detailContent);
  const currency = product.currency ?? "USD";
  const payload = {
    product: {
      slug: product.slug,
      name: jsonOrNull(product.name),
      description: jsonOrNull(product.description),
      image_keys: product.imageKeys,
      category_slug: product.categorySlug,
      brand_slug: product.brandSlug,
      has_variants: product.hasVariants,
      is_published: product.isPublished,
      fulfillment_type: product.fulfillmentType,
      sale_start_at: product.saleStartAt,
      sort_order: product.sortOrder,
      specifications: jsonOrNull(product.specifications),
      detail_content: detailContent,
      currency,
      seo_title: jsonOrNull(product.seoTitle),
      seo_description: jsonOrNull(product.seoDescription),
    },
    variants: input.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      variant_name: variant.variantName?.trim() || null,
      price: jsonOrNull(variant.price)?.[currency] ?? null,
      import_offer: variant.importOffer,
      stock: variant.stock,
      sold_individually: variant.soldIndividually,
      out_of_stock_reason: variant.outOfStockReason,
      out_of_stock_message: jsonOrNull(variant.outOfStockMessage),
      attributes: jsonOrNull(variant.attributes),
      image_keys: variant.imageKeys,
      is_active: variant.isActive,
      external_link: variant.externalLink,
    })),
    tag_slugs: input.tagSlugs ?? [],
    settings: {
      weight: product.weight,
      dimensions: jsonOrNull(product.dimensions),
      referral_commission_rate: product.referralCommissionRate,
      referral_commission_excluded: product.referralCommissionExcluded,
    },
  };
  const client = getGen3BrowserClient();
  const { data, error } =
    input.mode === "create" &&
    (shippingTemplateId || input.variants.some((v) => v.importOffer))
      ? await client.rpc("import_catalog_product", {
          ...payload,
          shipping_template_id: shippingTemplateId ?? null,
        })
      : await client.rpc("save_catalog_product_with_settings", {
          ...payload,
          mode: input.mode,
        });
  if (error) {
    const code =
      error.code === "23505" &&
      error.message.includes("catalog_products_business_key")
        ? "SLUG_EXISTS"
        : error.code;
    return { success: false, code, message: error.message };
  }
  if (!Array.isArray(data) || data.some((id) => typeof id !== "string")) {
    return {
      success: false,
      code: "INVALID_RESPONSE",
      message: "Invalid catalog save response",
    };
  }
  return { success: true, slug: product.slug, variantIds: data };
}

/** Build a variant payload after images have been uploaded. */
export function buildSaveVariantPayload(params: {
  id?: string;
  sku: string;
  variantName?: string;
  price: string;
  stock: number;
  soldIndividually?: boolean;
  currency: string;
  outOfStockReason?: string;
  outOfStockMessage?: Record<string, string>;
  attributes: unknown;
  imageKeys: string[];
  externalLink?: string;
}): SaveProductAdminVariant {
  const cleanedOosMessage: Record<string, string> = {};
  for (const [lang, text] of Object.entries(params.outOfStockMessage || {})) {
    const trimmed = text?.trim();
    if (trimmed) cleanedOosMessage[lang] = trimmed;
  }

  return {
    id: params.id || undefined,
    sku: params.sku,
    variantName: params.variantName,
    price: JSON.stringify({ [params.currency]: params.price }),
    stock: params.stock,
    soldIndividually: params.soldIndividually === true,
    outOfStockReason: params.outOfStockReason || null,
    outOfStockMessage:
      Object.keys(cleanedOosMessage).length > 0
        ? JSON.stringify(cleanedOosMessage)
        : null,
    attributes: JSON.stringify(params.attributes ?? {}),
    imageKeys: params.imageKeys,
    isActive: true,
    externalLink: sanitizeExternalLink(params.externalLink),
  };
}

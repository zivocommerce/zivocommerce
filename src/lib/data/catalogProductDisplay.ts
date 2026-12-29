import type { CatalogProduct } from "@/lib/catalog/gen3Catalog.server";
import { parseProductData } from "@/utils/productHelper";

export function displayCatalogCard(
  product: CatalogProduct,
  language: string,
  promotions: import("@/lib/pricing/resolveEffectivePrice").PromotionRecord[],
) {
  return parseProductData(
    {
      slug: product.slug,
      name: product.name,
      imageKeys: product.image_keys,
      updatedAt: product.updated_at,
      brandSlug: product.brand_slug,
      brand: product.brand,
      isPublished: true,
      saleStartAt: product.sale_start_at,
      hasVariants: product.has_variants,
      sortOrder: product.sort_order,
      fulfillmentType: product.fulfillment_type,
      tags: product.tags.flatMap(({ tag }) =>
        tag ? [{ tagSlug: tag.slug, tag }] : [],
      ),
      variants: product.variants.map((variant) => ({
        id: variant.id,
        stock: variant.stock,
        price: String(variant.price),

        externalLink: variant.external_link,
      })),
    },
    language,
    { promotions },
  );
}

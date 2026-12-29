import { getActivePromotions } from "@/lib/data/promotions";
import { getCachedCdnImageUrl } from "@/utils/cdn";
import { rewriteHtmlMediaSrc } from "@/lib/content/rewriteHtmlMediaSrc";
import {
  localeToLang,
  getPrimaryContentLanguage,
  resolveLocalizedRecord,
  resolveLocalizedText,
} from "@/i18n/locales";
import { getGen3CatalogProduct } from "@/lib/catalog/gen3Catalog.server";
import { displayCatalogOffer } from "@/lib/data/productOffer";
import type { AppliedPromotionSnapshot } from "@/lib/pricing/resolveEffectivePrice";
import type { ProductTagDisplay } from "@/utils/productHelper";

export type Variant = {
  id: string;
  sku: string;
  price: number;
  salePrice?: number;
  stock: number;
  soldIndividually?: boolean;
  outOfStockReason?: string | null;
  /** Resolved localized message for the current locale */
  outOfStockMessage?: string;
  attributes: Record<string, Record<string, string>>;
  imageKeys?: string[];
  /** CDN URLs for variant-specific gallery images */
  images?: string[];
  /** Set when an ITEM_PERCENTAGE promotion sets the effective price */
  appliedPromotion?: AppliedPromotionSnapshot;
  externalLink?: string | null;
};

export type ProductDetail = {
  slug: string;
  name: string;
  description: string;
  seoTitle?: string;
  seoDescription?: string;
  images: string[];
  tags: ProductTagDisplay[];
  detailContent: string;
  specifications?: Record<string, string>;
  brand?: { name: string; logo?: string };
  brandSlug?: string | null;
  categories: Array<{ name: string; slug: string }>;
  variants: Variant[];
  hasVariants: boolean;
  saleStartAt?: string | null;
  saleStartAtLabel?: string | null;
  isPurchasable: boolean;
  fulfillmentType?: string | null;
};

export async function getProductBySlug(
  slug: string,
  locale: string,
): Promise<ProductDetail | null> {
  const product = await getGen3CatalogProduct(slug);
  if (!product) return null;

  const language = localeToLang(locale);
  const localize = (value: unknown) => resolveLocalizedText(value, language);
  const imageName =
    resolveLocalizedText(product.name, getPrimaryContentLanguage()) ||
    "Product";
  const imageUrl = (key: string) =>
    getCachedCdnImageUrl(key, imageName, { updatedAt: product.updated_at });
  const offer = displayCatalogOffer(
    product,
    locale,
    await getActivePromotions(),
  );
  const { variants: offerVariants, ...availability } = offer;
  const specifications = resolveLocalizedRecord(
    product.specifications,
    language,
  );

  return {
    ...availability,
    slug,
    name: localize(product.name),
    description: localize(product.description),
    seoTitle: localize(product.seo_title) || undefined,
    seoDescription: localize(product.seo_description) || undefined,
    images: product.image_keys.map(imageUrl),
    detailContent: rewriteHtmlMediaSrc(
      localize(product.detail_content),
      imageUrl,
    ),
    specifications: Object.keys(specifications).length
      ? specifications
      : undefined,
    brandSlug: product.brand_slug,
    brand: product.brand
      ? {
          name: localize(product.brand.name),
          logo: product.brand.logo ? imageUrl(product.brand.logo) : undefined,
        }
      : undefined,
    categories: product.category
      ? [
          {
            slug: product.category.slug,
            name: localize(product.category.name),
          },
        ]
      : [],
    tags: product.tags.flatMap(({ tag }) =>
      tag
        ? [
            {
              slug: tag.slug,
              name: localize(tag.name),
              color: tag.color ?? undefined,
            },
          ]
        : [],
    ),
    variants: product.variants.map((variant, index) => ({
      ...offerVariants[index],
      sku: variant.sku,
      attributes: variant.attributes,
      imageKeys: variant.image_keys,
      images: variant.image_keys.map(imageUrl),
    })),
    hasVariants: product.has_variants,
  };
}

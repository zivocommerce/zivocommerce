import { getCachedCdnImageUrl } from "./cdn";
import {
  getPrimaryContentLanguage,
  resolveLocalizedText,
} from "@/i18n/locales";
import {
  isExternalFulfillment,
  sanitizeExternalLink,
} from "@/config/fulfillment";
import {
  resolveEffectivePrice,
  type PromotionRecord,
  type SupportedCurrency,
} from "@/lib/pricing/resolveEffectivePrice";

interface PriceData {
  USD?: string;
  EUR?: string;
  HKD?: string;
}

interface VariantData {
  id: string;
  stock?: number | null;
  price?: string | PriceData;
  salePrice?: string | PriceData | null;
  externalLink?: string | null;
}

export interface RawProduct {
  slug: string;
  name: string | Record<string, string>;
  imageKeys?: (string | null)[] | null;
  updatedAt?: string | null;
  brandSlug?: string | null;
  brand?: {
    name?: string | Record<string, string> | null;
    logo?: string | null;
    updatedAt?: string | null;
  } | null;
  tags?: Array<{
    tagSlug?: string | null;
    tag?: {
      slug?: string | null;
      name: string | Record<string, string>;
      color?: string | null;
    };
  }>;
  variants?: VariantData[];
  isPublished?: boolean | null;
  saleStartAt?: string | null;
  hasVariants?: boolean | null;
  sortOrder?: number | null;
  fulfillmentType?: string | null;
}

export type ProductTagDisplay = {
  slug?: string;
  name: string;
  color?: string;
};

export interface ProductDisplay {
  slug: string;
  name: string;
  price: number;
  salePrice?: number;
  /** True when product has multiple variants — show "from" price on cards */
  priceFrom?: boolean;
  image: string;
  /** Second gallery image for card hover crossfade (when available) */
  hoverImage?: string;
  brandSlug?: string;
  brandName?: string;
  brandLogo?: string;
  tags?: ProductTagDisplay[];
  variantId?: string;
  isPublished?: boolean;
  saleStartAt?: string | null;
  stock?: number;
  sortOrder?: number;
  fulfillmentType?: string | null;
  externalHref?: string | null;
}

export function parseProductData(
  product: RawProduct,
  language: string,
  options?: {
    promotions?: PromotionRecord[];
    at?: Date;
    currency?: SupportedCurrency;
  },
): ProductDisplay {
  const name = resolveLocalizedText(product.name, language) || "Product";

  let price = 0;
  let salePrice = 0;
  let stock = 0;
  let variantId = "";
  let externalHref: string | null | undefined;
  const variantCount = product.variants?.length ?? 0;

  if (product.variants && product.variants.length > 0) {
    const scored = product.variants.map((variant) => {
      const resolved = resolveEffectivePrice({
        productSlug: product.slug,
        price: variant.price,
        variantId: variant.id,
        currency: options?.currency,
        promotions: options?.promotions,
        at: options?.at,
      });
      const effectiveSale = resolved.isOnSale
        ? resolved.effectivePrice
        : undefined;
      const effective =
        effectiveSale != null && effectiveSale < resolved.listPrice
          ? effectiveSale
          : resolved.listPrice;
      return {
        variant,
        listPrice: resolved.listPrice,
        salePrice: effectiveSale,
        effective,
      };
    });

    const inStock = scored.filter((s) => (s.variant.stock || 0) > 0);
    const pool = inStock.length > 0 ? inStock : scored;
    pool.sort((a, b) => a.effective - b.effective || a.listPrice - b.listPrice);
    const best = pool[0];

    variantId = best.variant.id;
    stock = best.variant.stock || 0;
    price = best.listPrice;
    salePrice = best.salePrice || 0;
    if (isExternalFulfillment(product.fulfillmentType)) {
      externalHref =
        sanitizeExternalLink(best.variant.externalLink) ||
        product.variants
          .map((variant) => sanitizeExternalLink(variant.externalLink))
          .find((href): href is string => Boolean(href)) ||
        null;
    }
  }

  const tags: ProductTagDisplay[] = [];
  if (product.tags) {
    for (const pt of product.tags) {
      if (pt.tag) {
        const slug = pt.tag.slug || pt.tagSlug || undefined;
        tags.push({
          slug,
          name: resolveLocalizedText(pt.tag.name, language),
          color: pt.tag.color || undefined,
        });
      }
    }
  }

  const nameForImage =
    resolveLocalizedText(product.name, getPrimaryContentLanguage()) ||
    "Product";

  const brandSlug = product.brandSlug || undefined;
  const brandName = product.brand?.name
    ? resolveLocalizedText(product.brand.name, language)
    : undefined;
  const brandNameForLogo =
    (product.brand?.name
      ? resolveLocalizedText(product.brand.name, getPrimaryContentLanguage())
      : "") ||
    brandName ||
    brandSlug ||
    "Brand";
  const brandLogo = product.brand?.logo
    ? getCachedCdnImageUrl(product.brand.logo, brandNameForLogo, {
        updatedAt: product.brand.updatedAt,
      })
    : undefined;

  return {
    slug: product.slug,
    name,
    price,
    salePrice: salePrice && salePrice < price ? salePrice : undefined,
    priceFrom: Boolean(product.hasVariants) || variantCount > 1,
    image: getCachedCdnImageUrl(
      product.imageKeys && product.imageKeys.length > 0
        ? product.imageKeys[0]
        : undefined,
      nameForImage,
      { updatedAt: product.updatedAt },
    ),
    hoverImage:
      product.imageKeys && product.imageKeys.length > 1 && product.imageKeys[1]
        ? getCachedCdnImageUrl(product.imageKeys[1], nameForImage, {
            updatedAt: product.updatedAt,
          })
        : undefined,
    brandSlug,
    brandName: brandName || undefined,
    brandLogo,
    tags,
    variantId,
    isPublished: product.isPublished || false,
    saleStartAt: product.saleStartAt ?? null,
    stock,
    sortOrder: product.sortOrder ?? 0,
    fulfillmentType: product.fulfillmentType ?? null,
    externalHref,
  };
}

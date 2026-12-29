import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import {
  getGen3CatalogProduct,
  type CatalogProduct,
} from "@/lib/catalog/gen3Catalog.server";
import { formatSaleDateTime } from "@/lib/format/formatSaleDateTime";
import { getActivePromotions } from "@/lib/data/promotions";
import {
  resolveEffectivePrice,
  type PromotionRecord,
  type AppliedPromotionSnapshot,
} from "@/lib/pricing/resolveEffectivePrice";
import { isProductAvailableForPurchase } from "@/lib/product/productSaleSchedule";

export type ProductOfferVariant = {
  id: string;
  price: number;
  salePrice?: number;
  stock: number;
  soldIndividually: boolean;
  outOfStockReason: string | null;
  outOfStockMessage?: string;
  appliedPromotion?: AppliedPromotionSnapshot;
  externalLink: string | null;
};

export type ProductOffer = {
  isPurchasable: boolean;
  saleStartAt: string | null;
  saleStartAtLabel: string | null;
  fulfillmentType: string | null;
  variants: ProductOfferVariant[];
};

export function displayCatalogOffer(
  product: CatalogProduct,
  locale: string,
  promotions: PromotionRecord[] = [],
): ProductOffer {
  const language = localeToLang(locale);
  const saleStartAt = product.sale_start_at;
  const isPurchasable = isProductAvailableForPurchase({
    isPublished: true,
    saleStartAt,
  });

  return {
    isPurchasable,
    saleStartAt,
    saleStartAtLabel:
      !isPurchasable && saleStartAt
        ? formatSaleDateTime(saleStartAt, locale)
        : null,
    fulfillmentType: product.fulfillment_type,
    variants: product.variants.map((variant) => {
      const resolved = resolveEffectivePrice({
        productSlug: product.slug,
        price: Number(variant.price),
        variantId: variant.id,
        promotions,
      });
      return {
        id: variant.id,
        price: Number(variant.price),
        salePrice: resolved.isOnSale ? resolved.effectivePrice : undefined,
        appliedPromotion: resolved.appliedPromotion,
        stock: variant.stock,
        soldIndividually: variant.sold_individually,
        outOfStockReason: variant.out_of_stock_reason,
        outOfStockMessage:
          resolveLocalizedText(variant.out_of_stock_message, language) ||
          undefined,
        externalLink: variant.external_link,
      };
    }),
  };
}

/** Read a fresh offer so the product page can show current price and stock. */
export async function getProductOffer(
  slug: string,
  locale: string,
): Promise<ProductOffer | null> {
  const [product, promotions] = await Promise.all([
    getGen3CatalogProduct(slug),
    getActivePromotions(),
  ]);
  return product ? displayCatalogOffer(product, locale, promotions) : null;
}

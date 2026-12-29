import type { PromotionRecord } from "./resolveEffectivePrice";
import { isPromotionActive } from "./resolveEffectivePrice";
import { filterThresholdPromotions } from "./resolveOrderDiscounts";

export function isSiteWideThreshold(
  promotion: Pick<PromotionRecord, "productSlugs">,
): boolean {
  return !promotion.productSlugs?.length;
}

export function formatThresholdOffLabel(
  promotion: Pick<PromotionRecord, "discountType" | "discountValue">,
  formatMoney: (amount: number) => string,
): string {
  if (promotion.discountType === "PERCENTAGE") {
    return `${promotion.discountValue}%`;
  }
  return formatMoney(promotion.discountValue);
}

/** Homepage: one featured order-threshold promo (site-wide preferred, then priority). */
export function pickFeaturedThresholdPromotion(
  promotions: PromotionRecord[],
  at: Date = new Date(),
): PromotionRecord | null {
  const active = filterThresholdPromotions(promotions).filter((p) =>
    isPromotionActive(p, at),
  );
  if (!active.length) return null;

  return [...active].sort((a, b) => {
    const siteWideDelta =
      Number(isSiteWideThreshold(b)) - Number(isSiteWideThreshold(a));
    if (siteWideDelta !== 0) return siteWideDelta;
    return (b.priority ?? 0) - (a.priority ?? 0);
  })[0];
}

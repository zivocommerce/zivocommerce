import {
  isPromotionActive,
  roundMoney,
  type PromotionRecord,
} from "./resolveEffectivePrice";

export type LineSubtotal = {
  productSlug: string;
  subtotal: number;
};

export type ThresholdDiscountResult = {
  amount: number;
  promotion?: PromotionRecord;
};

export type OrderDiscountSnapshot = {
  threshold?: {
    promotionId?: string;
    name: unknown;
    amount: number;
    minOrderAmount?: number;
    discountType?: string;
    discountValue?: number;
    siteWide?: boolean;
  };
  coupon?: {
    couponId: string;
    code: string;
    name: unknown;
    amount: number;
  };
};

export function isItemPromotion(promotion: PromotionRecord): boolean {
  const type = promotion.promotionType ?? "ITEM_PERCENTAGE";
  return type === "ITEM_PERCENTAGE";
}

export function isThresholdPromotion(promotion: PromotionRecord): boolean {
  return promotion.promotionType === "ORDER_THRESHOLD";
}

export function filterItemPromotions(
  promotions: PromotionRecord[],
): PromotionRecord[] {
  return promotions.filter(isItemPromotion);
}

export function filterThresholdPromotions(
  promotions: PromotionRecord[],
): PromotionRecord[] {
  return promotions.filter(isThresholdPromotion);
}

export function computeEligibleSubtotal(
  lines: LineSubtotal[],
  productSlugs?: string[],
): number {
  if (!productSlugs?.length) {
    return roundMoney(lines.reduce((sum, line) => sum + line.subtotal, 0));
  }
  return roundMoney(
    lines
      .filter((line) => productSlugs.includes(line.productSlug))
      .reduce((sum, line) => sum + line.subtotal, 0),
  );
}

function computeThresholdAmount(
  promotion: PromotionRecord,
  subtotal: number,
): number {
  if (promotion.discountType === "FIXED_AMOUNT") {
    return roundMoney(Math.min(promotion.discountValue, subtotal));
  }
  if (promotion.discountType === "PERCENTAGE") {
    const pct = Number(promotion.discountValue);
    if (!Number.isFinite(pct) || pct <= 0) return 0;
    // Match PostgreSQL numeric rounding at half-cent boundaries (e.g. 2.01 × 50%).
    const amount = Math.min((subtotal * pct) / 100, subtotal);
    return roundMoney(amount + Number.EPSILON * amount);
  }
  return 0;
}

export function resolveBestThresholdDiscount(params: {
  subtotal: number;
  lines: LineSubtotal[];
  promotions: PromotionRecord[];
  at?: Date;
}): ThresholdDiscountResult {
  const { subtotal, lines, promotions, at = new Date() } = params;
  let best: ThresholdDiscountResult = { amount: 0 };

  for (const promotion of promotions) {
    if (!isThresholdPromotion(promotion) || !isPromotionActive(promotion, at)) {
      continue;
    }

    const minOrder = promotion.minOrderAmount ?? 0;
    const eligible = computeEligibleSubtotal(lines, promotion.productSlugs);
    if (eligible < minOrder) continue;

    const amount = computeThresholdAmount(promotion, subtotal);
    if (amount <= 0) continue;

    if (
      !best.promotion ||
      amount > best.amount ||
      (amount === best.amount &&
        (promotion.priority ?? 0) > (best.promotion.priority ?? 0))
    ) {
      best = { amount, promotion };
    }
  }

  return best;
}

export function resolveOrderDiscountTotal(params: {
  subtotal: number;
  thresholdAmount: number;
  couponAmount: number;
}): number {
  const { subtotal, thresholdAmount, couponAmount } = params;
  return roundMoney(Math.min(subtotal, thresholdAmount + couponAmount));
}

export type ThresholdDisplayHint = {
  type: "applied" | "almost";
  promotion: PromotionRecord;
  amount?: number;
  gap?: number;
};

export function resolveThresholdDisplay(params: {
  subtotal: number;
  lines: LineSubtotal[];
  promotions: PromotionRecord[];
  at?: Date;
}): ThresholdDisplayHint | null {
  const best = resolveBestThresholdDiscount(params);
  if (best.amount > 0 && best.promotion) {
    return {
      type: "applied",
      promotion: best.promotion,
      amount: best.amount,
    };
  }

  const { lines, promotions, at = new Date() } = params;
  let closest: { promotion: PromotionRecord; gap: number } | null = null;

  for (const promotion of promotions) {
    if (!isThresholdPromotion(promotion) || !isPromotionActive(promotion, at)) {
      continue;
    }
    const minOrder = promotion.minOrderAmount ?? 0;
    const eligible = computeEligibleSubtotal(lines, promotion.productSlugs);
    if (eligible >= minOrder) continue;

    const gap = roundMoney(minOrder - eligible);
    if (!closest || gap < closest.gap) {
      closest = { promotion, gap };
    }
  }

  if (!closest) return null;
  return {
    type: "almost",
    promotion: closest.promotion,
    gap: closest.gap,
  };
}

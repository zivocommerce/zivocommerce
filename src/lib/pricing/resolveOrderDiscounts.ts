export type {
  LineSubtotal,
  ThresholdDiscountResult,
  OrderDiscountSnapshot,
  ThresholdDisplayHint,
} from "@/lib/kit/resolveOrderDiscounts";

export {
  isItemPromotion,
  isThresholdPromotion,
  filterItemPromotions,
  filterThresholdPromotions,
  computeEligibleSubtotal,
  resolveBestThresholdDiscount,
  resolveOrderDiscountTotal,
  resolveThresholdDisplay,
} from "@/lib/kit/resolveOrderDiscounts";

import { resolvePromotionScheduleStatus } from "@/lib/pricing/resolveEffectivePrice";

type Promotion = Parameters<typeof resolvePromotionScheduleStatus>[0];

const STATUS_META: Record<
  ReturnType<typeof resolvePromotionScheduleStatus>,
  { color?: "default" | "warning" | "success" }
> = {
  disabled: { color: "default" },
  scheduled: { color: "warning" },
  ongoing: { color: "success" },
  ended: { color: "default" },
  invalid: { color: "default" },
};

export function isItemPercentagePromotion(promotion: {
  promotionType?: string | null;
}): boolean {
  return (
    !promotion.promotionType || promotion.promotionType === "ITEM_PERCENTAGE"
  );
}

export function isOrderThresholdPromotion(promotion: {
  promotionType?: string | null;
}): boolean {
  return promotion.promotionType === "ORDER_THRESHOLD";
}

export function getPromotionStatusMeta(promotion: Promotion, now = new Date()) {
  const status = resolvePromotionScheduleStatus(promotion, now);
  return { status, ...STATUS_META[status] };
}

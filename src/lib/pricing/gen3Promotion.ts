import type { PromotionRecord } from "./resolveEffectivePrice";

export const PROMOTION_FIELDS =
  "id,name,product_slugs,variant_ids,variant_rules,promotion_type,discount_type,discount_value,min_order_amount,start_date,end_date,priority";

export type Gen3Promotion = {
  id: string;
  name: Record<string, string>;
  product_slugs: string[];
  variant_ids?: string[];
  variant_rules?: PromotionRecord["variantRules"];
  promotion_type: string;
  discount_type: string;
  discount_value: number;
  min_order_amount: number | null;
  start_date: string;
  end_date: string;
  priority: number;
};

export function mapGen3Promotion(row: Gen3Promotion): PromotionRecord {
  return {
    id: row.id,
    name: row.name,
    promotionType: row.promotion_type,
    productSlugs: row.product_slugs,
    variantRules: row.variant_rules,
    discountType: row.discount_type,
    discountValue: Number(row.discount_value),
    minOrderAmount:
      row.min_order_amount === null ? undefined : Number(row.min_order_amount),
    startDate: row.start_date,
    endDate: row.end_date,
    priority: row.priority,
    isActive: true,
  };
}

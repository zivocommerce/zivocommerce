import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

import type { VariantRule } from "@/lib/kit/resolveEffectivePrice";
type PromotionInput = {
  id?: string;
  slug?: string | null;
  name: string;
  startDate: string;
  endDate: string;
  promotionType: string;
  productSlugs: string[];
  variantIds?: string[];
  discountType: string;
  discountValue: number;
  variantRules?: Record<string, VariantRule> | null;
  minOrderAmount?: number | null;
  priority: number;
  isActive: boolean;
};

export type AdminPromotion = Omit<PromotionInput, "id" | "name"> & {
  id: string;
  name: Record<string, string>;
  variantRules?: Record<string, VariantRule> | null;
};

const FIELDS =
  "id,slug,name,startDate:start_date,endDate:end_date,promotionType:promotion_type,productSlugs:product_slugs,variantIds:variant_ids,variantRules:variant_rules,discountType:discount_type,discountValue:discount_value,minOrderAmount:min_order_amount,priority,isActive:is_active";

function table() {
  return getGen3BrowserClient().from("catalog_promotions");
}

export async function listAdminPromotions() {
  const rows: AdminPromotion[] = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await table()
      .select(FIELDS)
      .order("start_date", { ascending: false })
      .order("id")
      .range(offset, offset + pageSize - 1)
      .overrideTypes<AdminPromotion[], { merge: false }>();
    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

export async function getAdminPromotion(id: string) {
  const { data, error } = await table()
    .select(FIELDS)
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<AdminPromotion | null, { merge: false }>();
  if (error) throw error;
  return data;
}

export async function setDefaultVariantOffer(
  id: string,
  rule: VariantRule | null,
  previous: VariantRule | null,
) {
  const { error } = await getGen3BrowserClient().rpc(
    "set_default_variant_offer",
    {
      target_id: id,
      rule_type: rule?.discountType ?? null,
      rule_value: rule?.discountValue ?? null,
      expected_rule: previous,
    },
  );
  if (error) throw error;
  notifyPromotionChange();
}
function notifyPromotionChange() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("catalog-promotions");
  channel.postMessage("changed");
  channel.close();
}
export async function saveAdminPromotion(input: PromotionInput) {
  const row = {
    slug: input.slug ?? null,
    name: JSON.parse(input.name),
    start_date: input.startDate,
    end_date: input.endDate,
    promotion_type: input.promotionType,
    product_slugs: input.productSlugs,
    variant_ids: input.variantIds ?? [],
    discount_type: input.discountType,
    discount_value:
      input.promotionType === "ITEM_PERCENTAGE" ? null : input.discountValue,
    variant_rules:
      input.promotionType === "ITEM_PERCENTAGE"
        ? (input.variantRules ?? {})
        : null,
    min_order_amount: input.minOrderAmount ?? null,
    priority: input.priority,
    is_active: input.isActive,
  };
  const query = input.id
    ? table().update(row).eq("id", input.id)
    : table().insert(row);
  const { error } = await query.select("id").single();
  if (error) throw error;
  notifyPromotionChange();
}

export async function deleteAdminPromotion(id: string) {
  const { error } = await table().delete().eq("id", id).select("id").single();
  if (error) throw error;
  notifyPromotionChange();
}

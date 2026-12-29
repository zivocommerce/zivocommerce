"use client";

import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import {
  PROMOTION_FIELDS,
  mapGen3Promotion,
  type Gen3Promotion,
} from "./gen3Promotion";
import type { PromotionRecord } from "@/lib/pricing/resolveEffectivePrice";
import { isPromotionActive } from "@/lib/pricing/resolveEffectivePrice";

/** Client-side: fetch promotions active at `at`. */
export async function fetchActivePromotionsClient(
  at: Date = new Date(),
): Promise<PromotionRecord[]> {
  try {
    const { data, error } = await getGen3BrowserClient()
      .from("catalog_promotions")
      .select(PROMOTION_FIELDS)
      .eq("is_active", true)
      .order("priority", { ascending: false })
      .order("id");
    if (error) throw error;
    return (data as Gen3Promotion[])
      .map(mapGen3Promotion)
      .filter((promotion) => isPromotionActive(promotion, at));
  } catch (error) {
    console.error("Could not load Gen 3 promotions:", error);
    return [];
  }
}

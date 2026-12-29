import { rethrowStorefrontCacheSignal } from "@/lib/cache/storefrontRevision";
import {
  PROMOTION_FIELDS,
  mapGen3Promotion,
} from "@/lib/pricing/gen3Promotion";
import type { PromotionRecord } from "@/lib/pricing/resolveEffectivePrice";
import { isPromotionActive } from "@/lib/pricing/resolveEffectivePrice";
import {
  catalogBackendConfigured,
  catalogDataApi,
} from "@/lib/catalog/gen3DataApi";

/** Server-side promotions active at `at`. */
export async function getActivePromotions(
  at: Date = new Date(),
): Promise<PromotionRecord[]> {
  if (!catalogBackendConfigured()) return [];
  try {
    const response = await catalogDataApi("catalog_promotions", {
      query: new URLSearchParams({
        select: PROMOTION_FIELDS,
        order: "priority.desc,id.asc",
      }),
    });
    if (!response.ok)
      throw new Error(`Promotion lookup failed (${response.status})`);
    const rows = await response.json();
    return rows
      .map(mapGen3Promotion)
      .filter((promotion: PromotionRecord) => isPromotionActive(promotion, at));
  } catch (error) {
    rethrowStorefrontCacheSignal(error);
    console.error("Could not load promotions:", error);
    return [];
  }
}

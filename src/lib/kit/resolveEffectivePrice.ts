/**
 * Runtime price resolution for promotions.
 * Variant targeting uses persisted SKU or product-wide rules.
 * Overlapping promotions: lowest effective price (max discount); tie-break by priority.
 */

import { roundMoney } from "./money";
import { isPromotionScheduleOngoing } from "./promotionSchedule";

export { roundMoney } from "./money";

export type SupportedCurrency = "USD" | "EUR" | "HKD";

export type PriceJson =
  | string
  | number
  | {
      USD?: string | number;
      EUR?: string | number;
      HKD?: string | number;
    }
  | null
  | undefined;

export type LocalizedText = string | Record<string, string>;

export type VariantRule = {
  discountType: "PERCENTAGE" | "FIXED_PRICE" | "FIXED_AMOUNT";
  discountValue: number;
};
export type PromotionRecord = {
  variantRules?: Record<string, VariantRule> | null;
  id?: string;
  name: LocalizedText;
  promotionType?: string | null;
  productSlugs: string[];
  discountType: string;
  discountValue: number;
  minOrderAmount?: number | null;
  startDate: string;
  endDate: string;
  priority?: number | null;
  isActive?: boolean | null;
};

export type AppliedPromotionSnapshot = {
  id?: string;
  name: LocalizedText;
  discountType: string;
  discountValue: number;
  endDate?: string;
};

export type ResolveEffectivePriceResult = {
  /** List price from variant.price */
  listPrice: number;
  /** Final price used for checkout */
  effectivePrice: number;
  /** Set when a promotion determined the effective price */
  appliedPromotion?: AppliedPromotionSnapshot;
  /** True when effectivePrice < listPrice */
  isOnSale: boolean;
};

/** Parse a localized promotion or coupon name from JSON. */
export function parsePromotionName(value: unknown): Record<string, string> {
  if (value == null) return {};
  if (typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, string>;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed) as Record<string, string>;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed;
        }
      } catch {
        return {};
      }
    }
  }
  return {};
}

function parseFiniteNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

const PRICE_CURRENCY_FALLBACK_ORDER: SupportedCurrency[] = [
  "USD",
  "EUR",
  "HKD",
];

function isBlankAmount(value: unknown): boolean {
  return value == null || value === "";
}

/**
 * Store uses one checkout currency. Amounts are tagged with a code when saved,
 * but switching USD→EUR must keep the same number (no FX, no blank catalog).
 */
function amountFromRecord(
  record: Record<string, unknown>,
  currency: string,
): unknown {
  if (!isBlankAmount(record[currency])) return record[currency];
  for (const code of PRICE_CURRENCY_FALLBACK_ORDER) {
    if (code === currency) continue;
    if (!isBlankAmount(record[code]) && parseFiniteNumber(record[code]) > 0) {
      return record[code];
    }
  }
  for (const value of Object.values(record)) {
    if (!isBlankAmount(value) && parseFiniteNumber(value) > 0) return value;
  }
  return record[currency];
}

function parsePriceRecord(value: unknown): unknown {
  if (value == null) return null;
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (!trimmed.startsWith("{")) return trimmed;
    try {
      return JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  return value;
}

/**
 * Read the amount for `currency`. A bare number is unscoped. If the object has
 * no key for the current store currency, use another stored amount.
 */
export function parsePriceFromJson(
  value: PriceJson,
  currency: SupportedCurrency = "USD",
): number {
  const parsed = parsePriceRecord(value);
  if (parsed == null) return 0;
  if (typeof parsed === "number" || typeof parsed === "string") {
    return parseFiniteNumber(parsed);
  }
  if (typeof parsed !== "object" || Array.isArray(parsed)) return 0;
  return parseFiniteNumber(
    amountFromRecord(parsed as Record<string, unknown>, currency),
  );
}

/** Admin price field text. Falls back to another stored amount when needed. */
export function readCurrencyPriceInput(
  value: unknown,
  currency: string,
): string {
  const parsed = parsePriceRecord(value);
  if (parsed == null) return "";
  if (typeof parsed === "number") {
    return Number.isFinite(parsed) ? String(parsed) : "";
  }
  if (typeof parsed === "string") return parsed;
  if (typeof parsed !== "object" || Array.isArray(parsed)) return "";
  const raw = amountFromRecord(parsed as Record<string, unknown>, currency);
  if (isBlankAmount(raw)) return "";
  return String(raw);
}

export function isPromotionActive(
  promotion: Pick<PromotionRecord, "startDate" | "endDate" | "isActive">,
  at: Date,
): boolean {
  return isPromotionScheduleOngoing(promotion, at);
}

export function computePromotionPrice(
  listPrice: number,
  promotion: Pick<PromotionRecord, "discountType" | "discountValue">,
): number | null {
  if (promotion.discountType === "FIXED_AMOUNT")
    return promotion.discountValue > 0 && promotion.discountValue < listPrice
      ? roundMoney(
          listPrice - promotion.discountValue + Number.EPSILON * listPrice,
        )
      : null;
  if (promotion.discountType === "FIXED_PRICE")
    return promotion.discountValue > 0 ? promotion.discountValue : null;
  if (promotion.discountType !== "PERCENTAGE") return null;
  const pct = Number(promotion.discountValue);
  if (!Number.isFinite(pct) || pct <= 0 || pct >= 100) return null;
  return roundMoney(
    (listPrice * (100 - pct)) / 100 + Number.EPSILON * listPrice,
  );
}

function pickBestPromotion(
  productSlug: string,
  listPrice: number,
  promotions: PromotionRecord[],
  at: Date,
  variantId?: string,
): { price: number; promotion: PromotionRecord } | null {
  let best: { price: number; promotion: PromotionRecord } | null = null;

  for (const campaign of promotions) {
    const rule =
      (variantId ? campaign.variantRules?.[variantId] : undefined) ??
      campaign.variantRules?.["product:" + productSlug];
    if (!rule) continue;
    const promotion = { ...campaign, ...rule };
    if (!isPromotionActive(promotion, at)) continue;
    const promotionType = promotion.promotionType ?? "ITEM_PERCENTAGE";
    if (promotionType !== "ITEM_PERCENTAGE") continue;
    if (!promotion.productSlugs?.includes(productSlug)) continue;

    const promoPrice = computePromotionPrice(listPrice, promotion);
    if (promoPrice == null || promoPrice >= listPrice) continue;

    if (!best) {
      best = { price: promoPrice, promotion };
      continue;
    }

    if (promoPrice < best.price) {
      best = { price: promoPrice, promotion };
      continue;
    }

    if (
      promoPrice === best.price &&
      (promotion.priority ?? 0) > (best.promotion.priority ?? 0)
    ) {
      best = { price: promoPrice, promotion };
    }
  }

  return best;
}

export function resolveEffectivePrice(params: {
  productSlug: string;
  variantId?: string;
  price: PriceJson;
  currency?: SupportedCurrency;
  at?: Date;
  promotions?: PromotionRecord[];
}): ResolveEffectivePriceResult {
  const {
    productSlug,
    price,
    currency = "USD",
    at = new Date(),
    promotions = [],
  } = params;

  const listPrice = parsePriceFromJson(price, currency);

  const bestPromotion = pickBestPromotion(
    productSlug,
    listPrice,
    promotions,
    at,
    params.variantId,
  );

  if (bestPromotion) {
    return {
      listPrice,
      effectivePrice: bestPromotion.price,
      appliedPromotion: {
        id: bestPromotion.promotion.id,
        name: bestPromotion.promotion.name,
        discountType: bestPromotion.promotion.discountType,
        discountValue: bestPromotion.promotion.discountValue,
        endDate: bestPromotion.promotion.endDate.startsWith("9999-")
          ? undefined
          : bestPromotion.promotion.endDate,
      },
      isOnSale: bestPromotion.price < listPrice,
    };
  }

  return {
    listPrice,
    effectivePrice: listPrice,
    isOnSale: false,
  };
}

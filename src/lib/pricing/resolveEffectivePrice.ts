export type {
  SupportedCurrency,
  PriceJson,
  LocalizedText,
  PromotionRecord,
  AppliedPromotionSnapshot,
  ResolveEffectivePriceResult,
} from "@/lib/kit/resolveEffectivePrice";

export {
  parsePriceFromJson,
  readCurrencyPriceInput,
  parsePromotionName,
  isPromotionActive,
  resolveEffectivePrice,
  roundMoney,
} from "@/lib/kit/resolveEffectivePrice";

export {
  isPromotionScheduleOngoing,
  resolvePromotionScheduleStatus,
  type PromotionScheduleStatus,
} from "@/lib/kit/promotionSchedule";

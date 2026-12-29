export const COUPON_TEMPLATE_LANGS = ["en", "zh", "ja", "ko"] as const;

export type CouponTemplateLang = (typeof COUPON_TEMPLATE_LANGS)[number];

export type CouponNameTemplate = {
  id: string;
  label: string;
  names: Record<CouponTemplateLang, string>;
};

/**
 * Six intents, no overlap. Dates / audience / value stay on the form.
 * Names cover the four installed languages.
 */
export const COUPON_NAME_TEMPLATES: CouponNameTemplate[] = [
  {
    id: "welcome",
    label: "Welcome Coupon",
    names: {
      en: "Welcome Coupon",
      zh: "新客欢迎优惠券",
      ja: "新規会員クーポン",
      ko: "신규 회원 쿠폰",
    },
  },
  {
    id: "first-order",
    label: "First Order Coupon",
    names: {
      en: "First Order Coupon",
      zh: "首单专享优惠券",
      ja: "初回限定クーポン",
      ko: "첫 주문 전용 쿠폰",
    },
  },
  {
    id: "assigned-exclusive",
    label: "Exclusive Offer Coupon",
    names: {
      en: "Exclusive Offer Coupon",
      zh: "专属定向优惠券",
      ja: "限定クーポン",
      ko: "전용 쿠폰",
    },
  },
  {
    id: "storewide-discount",
    label: "Storewide Discount Coupon",
    names: {
      en: "Storewide Discount Coupon",
      zh: "全场折扣优惠券",
      ja: "全品割引クーポン",
      ko: "전 품목 할인 쿠폰",
    },
  },
  {
    id: "holiday",
    label: "Holiday Gift Coupon",
    names: {
      en: "Holiday Gift Coupon",
      zh: "节日礼遇优惠券",
      ja: "ホリデー特典クーポン",
      ko: "홀리데이 쿠폰",
    },
  },
  {
    id: "winback",
    label: "We Miss You Coupon",
    names: {
      en: "We Miss You Coupon",
      zh: "回购唤醒优惠券",
      ja: "おかえりクーポン",
      ko: "재방문 쿠폰",
    },
  },
];

export function getCouponNameTemplate(
  id: string,
): CouponNameTemplate | undefined {
  return COUPON_NAME_TEMPLATES.find((item) => item.id === id);
}

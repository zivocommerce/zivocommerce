export const RETURN_REASONS = [
  "DEFECTIVE",
  "WRONG_ITEM",
  "NOT_AS_DESCRIBED",
  "CHANGED_MIND",
  "DAMAGED_IN_SHIPPING",
  "OTHER",
] as const;

export type ReturnReason = (typeof RETURN_REASONS)[number];

const REASON_LABELS: Record<ReturnReason, Record<string, string>> = {
  DEFECTIVE: {
    en: "Defective or quality issue",
    zh: "商品瑕疵或品质问题",
    ja: "不良品・品質問題",
    ko: "불량 또는 품질 문제",
  },
  WRONG_ITEM: {
    en: "Wrong item received",
    zh: "收到错误商品",
    ja: "誤配送",
    ko: "잘못된 상품 수령",
  },
  NOT_AS_DESCRIBED: {
    en: "Not as described",
    zh: "与描述不符",
    ja: "説明と異なる",
    ko: "설명과 다름",
  },
  CHANGED_MIND: {
    en: "Changed my mind",
    zh: "改变主意",
    ja: "気が変わった",
    ko: "단순 변심",
  },
  DAMAGED_IN_SHIPPING: {
    en: "Damaged in shipping",
    zh: "配送途中损坏",
    ja: "配送中の破損",
    ko: "배송 중 파손",
  },
  OTHER: {
    en: "Other",
    zh: "其他",
    ja: "その他",
    ko: "기타",
  },
};

export const getReturnReasonLabel = (
  reason: ReturnReason,
  language: string,
): string => {
  const labels = REASON_LABELS[reason];
  return labels[language] || labels.en;
};

export const getReturnReasonOptions = (language: string) =>
  RETURN_REASONS.map((reason) => ({
    value: reason,
    label: getReturnReasonLabel(reason, language),
  }));

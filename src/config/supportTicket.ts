import { languageChain, localeToLang } from "@/i18n/localeRegistry";

export type TicketStatus =
  | "OPEN"
  | "WAITING_USER"
  | "WAITING_ADMIN"
  | "RESOLVED"
  | "CLOSED";

export type TicketCategory =
  | "ORDER"
  | "PRODUCT"
  | "PAYMENT"
  | "ACCOUNT"
  | "OTHER";

export type TicketSource = "USER" | "GUEST" | "ADMIN";

const STATUS_LABELS: Record<TicketStatus, Record<string, string>> = {
  OPEN: {
    en: "Open",
    zh: "待处理",
    ja: "未対応",
    ko: "접수됨",
  },
  WAITING_USER: {
    en: "Awaiting Your Reply",
    zh: "等待用户回复",
    ja: "ユーザー返信待ち",
    ko: "고객 답변 대기",
  },
  WAITING_ADMIN: {
    en: "Awaiting Support",
    zh: "等待客服回复",
    ja: "サポート返信待ち",
    ko: "고객센터 답변 대기",
  },
  RESOLVED: {
    en: "Resolved",
    zh: "已解决",
    ja: "解決済み",
    ko: "해결됨",
  },
  CLOSED: {
    en: "Closed",
    zh: "已关闭",
    ja: "クローズ",
    ko: "종료",
  },
};

const CATEGORY_LABELS: Record<TicketCategory, Record<string, string>> = {
  ORDER: {
    en: "Order",
    zh: "订单",
    ja: "注文",
    ko: "주문",
  },
  PRODUCT: {
    en: "Product",
    zh: "商品",
    ja: "商品",
    ko: "상품",
  },
  PAYMENT: {
    en: "Payment",
    zh: "付款",
    ja: "支払い",
    ko: "결제",
  },
  ACCOUNT: {
    en: "Account",
    zh: "账户",
    ja: "アカウント",
    ko: "계정",
  },
  OTHER: {
    en: "Other",
    zh: "其他",
    ja: "その他",
    ko: "기타",
  },
};

export function toTicketLang(locale: string): string {
  const labelled = STATUS_LABELS.OPEN;
  return (
    languageChain(localeToLang(locale)).find((lang) => labelled[lang]) ?? "en"
  );
}

export function getTicketStatusLabel(status: string, locale: string): string {
  const lang = toTicketLang(locale);
  return STATUS_LABELS[status as TicketStatus]?.[lang] ?? status;
}

export function getTicketCategoryLabel(
  category: string,
  locale: string,
): string {
  const lang = toTicketLang(locale);
  return CATEGORY_LABELS[category as TicketCategory]?.[lang] ?? category;
}

export function getTicketStatusOptions(locale: string) {
  const lang = toTicketLang(locale);
  return (Object.keys(STATUS_LABELS) as TicketStatus[]).map((value) => ({
    value,
    label: STATUS_LABELS[value][lang],
  }));
}

export function getTicketCategoryOptions(locale: string) {
  const lang = toTicketLang(locale);
  return (Object.keys(CATEGORY_LABELS) as TicketCategory[]).map((value) => ({
    value,
    label: CATEGORY_LABELS[value][lang],
  }));
}

export function getTicketStatusColor(
  status: string,
): "default" | "primary" | "success" | "error" | "warning" {
  switch (status) {
    case "OPEN":
      return "warning";
    case "WAITING_ADMIN":
      return "error";
    case "WAITING_USER":
      return "primary";
    case "RESOLVED":
      return "success";
    case "CLOSED":
      return "default";
    default:
      return "default";
  }
}

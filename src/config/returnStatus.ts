import enStatus from "../i18n/locales/return-status/en.json";
import zhStatus from "../i18n/locales/return-status/zh.json";
import jaStatus from "../i18n/locales/return-status/ja.json";
import koStatus from "../i18n/locales/return-status/ko.json";

export const RETURN_STATUSES = [
  "PENDING",
  "AWAITING_RETURN",
  "RETURN_RECEIVED",
  "EXCHANGE_PROCESSING",
  "EXCHANGE_SHIPPED",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
] as const;

export type ReturnStatus = (typeof RETURN_STATUSES)[number];

const returnStatusTranslations: Record<string, Record<string, string>> = {
  en: enStatus.returnStatus,
  zh: zhStatus.returnStatus,
  ja: jaStatus.returnStatus,
  ko: koStatus.returnStatus,
};

export const getReturnStatusLabel = (
  status: string,
  language: string,
): string => {
  const translations =
    returnStatusTranslations[language] || returnStatusTranslations.en;
  return translations[status] || status;
};

export const getReturnStatusColor = (status: string): string => {
  switch (status) {
    case "PENDING":
      return "#f59e0b";
    case "AWAITING_RETURN":
      return "#06b6d4";
    case "RETURN_RECEIVED":
      return "#8b5cf6";
    case "EXCHANGE_PROCESSING":
      return "#6366f1";
    case "EXCHANGE_SHIPPED":
      return "#3b82f6";
    case "COMPLETED":
      return "#059669";
    case "REJECTED":
      return "#ef4444";
    case "CANCELLED":
      return "#6b7280";
    default:
      return "#6b7280";
  }
};

export const getReturnStatusOptions = (language: string) => {
  const translations =
    returnStatusTranslations[language] || returnStatusTranslations.en;
  return RETURN_STATUSES.map((status) => ({
    value: status,
    label: translations[status],
  }));
};

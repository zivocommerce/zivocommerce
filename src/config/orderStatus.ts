import enStatus from "../i18n/locales/order-status/en.json";
import zhStatus from "../i18n/locales/order-status/zh.json";
import jaStatus from "../i18n/locales/order-status/ja.json";
import koStatus from "../i18n/locales/order-status/ko.json";
import { pickByLanguage } from "@/i18n/localeRegistry";

export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PROCESSING",
  "SHIPPED",
  "PARTIALLY_SHIPPED",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
] as const;

export const PAYMENT_STATUSES = [
  "PENDING",
  "PAID",
  "FAILED",
  "CANCELLED",
] as const;

export const SHIPMENT_STATUSES = [
  "PENDING",
  "SHIPPED",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "FAILED",
  "RETURNED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

const orderStatusTranslations: Record<string, Record<string, string>> = {
  en: enStatus.orderStatus,
  zh: zhStatus.orderStatus,
  ja: jaStatus.orderStatus,
  ko: koStatus.orderStatus,
};

const paymentStatusTranslations: Record<string, Record<string, string>> = {
  en: enStatus.paymentStatus,
  zh: zhStatus.paymentStatus,
  ja: jaStatus.paymentStatus,
  ko: koStatus.paymentStatus,
};

const shipmentStatusTranslations: Record<string, Record<string, string>> = {
  en: enStatus.shipmentStatus,
  zh: zhStatus.shipmentStatus,
  ja: jaStatus.shipmentStatus,
  ko: koStatus.shipmentStatus,
};

const commonTranslations: Record<string, Record<string, string>> = {
  en: enStatus.common,
  zh: zhStatus.common,
  ja: jaStatus.common,
  ko: koStatus.common,
};

export const getOrderStatusLabel = (
  status: OrderStatus | "EXPIRED" | "READY_FOR_PICKUP",
  language: string,
): string => {
  const translations = pickByLanguage(orderStatusTranslations, language);
  return translations[status] || status;
};

export const getPaymentStatusLabel = (
  status: PaymentStatus,
  language: string,
): string => {
  const translations = pickByLanguage(paymentStatusTranslations, language);
  return translations[status] || status;
};

export const getShipmentStatusLabel = (
  status: ShipmentStatus,
  language: string,
): string => {
  const translations = pickByLanguage(shipmentStatusTranslations, language);
  return translations[status] || status;
};

export const getOrderStatusOptions = (language: string) => {
  const translations = pickByLanguage(orderStatusTranslations, language);
  return ORDER_STATUSES.map((status) => ({
    value: status,
    label: translations[status],
  }));
};

export const getPaymentStatusOptions = (language: string) => {
  const translations = pickByLanguage(paymentStatusTranslations, language);
  return PAYMENT_STATUSES.map((status) => ({
    value: status,
    label: translations[status],
  }));
};

const MANUAL_PAYMENT_STATUSES = ["PENDING", "PAID"] as const;

export const getManualPaymentStatusOptions = (
  language: string,
  current?: string | null,
) => {
  const translations = pickByLanguage(paymentStatusTranslations, language);
  const values = new Set<string>(MANUAL_PAYMENT_STATUSES);
  if (current) values.add(current);
  return [...values].map((status) => ({
    value: status,
    label: translations[status] || status,
  }));
};

export const getShipmentStatusOptions = (language: string) => {
  const translations = pickByLanguage(shipmentStatusTranslations, language);
  return SHIPMENT_STATUSES.map((status) => ({
    value: status,
    label: translations[status],
  }));
};

export const getCommonLabel = (key: string, language: string): string => {
  const translations = pickByLanguage(commonTranslations, language);
  return translations[key] || key;
};

export const getOrderStatusColor = (status: string): string => {
  switch (status) {
    case "PENDING_PAYMENT":
      return "#f59e0b";
    case "PAID":
      return "#10b981";
    case "READY_FOR_PICKUP":
    case "PROCESSING":
      return "#10b981";
    case "SHIPPED":
      return "#8b5cf6";
    case "PARTIALLY_SHIPPED":
      return "#06b6d4";
    case "DELIVERED":
      return "#059669";
    case "COMPLETED":
      return "#16a34a";
    case "CANCELLED":
      return "#6b7280";
    default:
      return "#6b7280";
  }
};

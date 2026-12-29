import {
  localeToLang,
  parseJsonField,
  resolveLocalizedText,
} from "@/i18n/locales";
import { formatThresholdOffLabel } from "@/lib/pricing/formatPromoLabel";
import { formatMoney } from "@/utils/money";
import type { StoreCurrency } from "@/config/storeCommerce";

export type OrderDiscountSnapshot = {
  threshold?: {
    promotionId?: string;
    name?: unknown;
    amount: number;
    minOrderAmount?: number;
    discountType?: string;
    discountValue?: number;
    siteWide?: boolean;
  };
  coupon?: {
    couponId: string;
    code: string;
    name?: unknown;
    amount: number;
  };
};

export type OrderDiscountLine = {
  key: string;
  label: string;
  amount: number;
};

export function parseOrderDiscountSnapshot(
  value: unknown,
): OrderDiscountSnapshot | null {
  const parsed = parseJsonField<OrderDiscountSnapshot>(value);
  if (!parsed || typeof parsed !== "object") return null;
  return parsed;
}

function thresholdLabel(
  th: NonNullable<OrderDiscountSnapshot["threshold"]>,
  locale: string,
  t: (key: string, values?: Record<string, string | number>) => string,
  currency: StoreCurrency | string = "USD",
): string {
  if (
    th.minOrderAmount != null &&
    th.discountType &&
    th.discountValue != null
  ) {
    const formatPrice = (amount: number) =>
      formatMoney(amount, currency, locale);
    const min = formatPrice(th.minOrderAmount);
    const off = formatThresholdOffLabel(
      { discountType: th.discountType, discountValue: th.discountValue },
      formatPrice,
    );
    if (th.siteWide !== false) {
      return t("purchases.spendgateMarkdownStorefrontsiteBroad", { min, off });
    }
    return t("purchases.spendgateMarkdownSpec", { min, off });
  }
  return (
    resolveLocalizedText(th.name, localeToLang(locale)) ||
    t("purchases.spendgateMarkdown")
  );
}

export function buildOrderDiscountLines(params: {
  discount?: number | null;
  discountSnapshot?: unknown;
  locale: string;
  currency?: StoreCurrency | string;
  t: (key: string, values?: Record<string, string | number>) => string;
}): OrderDiscountLine[] {
  const { discount, discountSnapshot, locale, currency = "USD", t } = params;
  const snapshot = parseOrderDiscountSnapshot(discountSnapshot);
  const lines: OrderDiscountLine[] = [];

  if (snapshot?.threshold?.amount && snapshot.threshold.amount > 0) {
    lines.push({
      key: "threshold",
      label: thresholdLabel(snapshot.threshold, locale, t, currency),
      amount: snapshot.threshold.amount,
    });
  }

  if (snapshot?.coupon?.amount && snapshot.coupon.amount > 0) {
    lines.push({
      key: "coupon",
      label: t("purchases.voucherMarkdownSpec", {
        code: snapshot.coupon.code,
      }),
      amount: snapshot.coupon.amount,
    });
  }

  const snapshotTotal = lines.reduce((sum, line) => sum + line.amount, 0);
  const orderDiscount = discount ?? 0;
  if (orderDiscount > 0 && snapshotTotal <= 0) {
    lines.push({
      key: "discount",
      label: t("purchases.markdown"),
      amount: orderDiscount,
    });
  } else if (orderDiscount > snapshotTotal + 0.001) {
    lines.push({
      key: "discount-other",
      label: t("purchases.markdown"),
      amount: orderDiscount - snapshotTotal,
    });
  }

  return lines;
}

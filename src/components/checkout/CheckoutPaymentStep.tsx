"use client";

import { Alert } from "@mui/material";
import { useTranslations } from "next-intl";
import {
  isPaymentMethodId,
  type PaymentMethodId,
} from "@/config/paymentProviders";
import MockPaymentPanel from "@/components/checkout/MockPaymentPanel";
import PayPalPaymentPanel from "@/components/checkout/PayPalPaymentPanel";
import StripePaymentPanel from "@/components/checkout/StripePaymentPanel";

export type CheckoutPaymentOrder = {
  status: string;
  currency: string;
  total: number;
} | null;

export type CheckoutPaymentMethods = {
  stripe: boolean;
  paypal: boolean;
  mock: boolean;
  stripeTest: boolean;
  paypalTest: boolean;
};

export default function CheckoutPaymentStep({
  orderId,
  locale,
  method,
  order,
  methods,
}: {
  orderId: string;
  locale: string;
  method: string | null;
  order: CheckoutPaymentOrder;
  methods?: CheckoutPaymentMethods;
}) {
  const t = useTranslations("bill");
  if (!methods) return <p role="status">{t("purchases.waiting")}</p>;
  if (!isPaymentMethodId(method) || !methods[method]) {
    return <Alert severity="warning">{t("settle.tenderOffline")}</Alert>;
  }
  return method === "mock" ? (
    <MockPaymentPanel orderId={orderId} locale={locale} order={order} />
  ) : method === "stripe" ? (
    <StripePaymentPanel orderId={orderId} />
  ) : (
    <PayPalPaymentPanel
      key={orderId}
      orderId={orderId}
      locale={locale}
      amount={order?.total}
      currency={order?.currency}
    />
  );
}

export function paymentStepQuery(orderId: string, method: PaymentMethodId) {
  const params = new URLSearchParams({
    step: "payment",
    orderId,
    method,
  });
  return params.toString();
}

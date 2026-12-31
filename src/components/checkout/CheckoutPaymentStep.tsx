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

export default function CheckoutPaymentStep({
  orderId,
  locale,
  method,
  order,
}: {
  orderId: string;
  locale: string;
  method: string | null;
  order: CheckoutPaymentOrder;
}) {
  const t = useTranslations("bill");
  if (!method || !isPaymentMethodId(method)) {
    return <Alert severity="warning">{t("settle.tenderOffline")}</Alert>;
  }

  if (method === "mock") {
    return <MockPaymentPanel orderId={orderId} locale={locale} order={order} />;
  }
  if (method === "stripe") {
    return <StripePaymentPanel orderId={orderId} />;
  }
  return (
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

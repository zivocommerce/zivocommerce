import {
  isPaymentMethodId,
  type PaymentMethodId,
} from "@/config/paymentProviders";

type AwaitingPaymentOrder = {
  id?: string | null;
  status?: string | null;
  paymentStatus?: string | null;
  paymentMethod?: string | null;
};

export function isOrderAwaitingPayment(order: AwaitingPaymentOrder) {
  if (order.paymentStatus !== "PENDING" || order.status !== "PENDING_PAYMENT") {
    return false;
  }
  const method = order.paymentMethod?.trim().toLowerCase();
  return isPaymentMethodId(method);
}

/** Locale-free path for next-intl navigation, or wrap with `localizedPath` for string URLs. */
export function getContinuePaymentPath(
  orderId: string,
  paymentMethod?: string | null,
) {
  const method = paymentMethod?.trim().toLowerCase();
  const params = new URLSearchParams({
    step: "payment",
    orderId,
  });
  if (isPaymentMethodId(method)) {
    params.set("method", method);
  }
  return `/checkout?${params.toString()}`;
}

export function continuePaymentMethod(
  paymentMethod?: string | null,
): PaymentMethodId | null {
  const method = paymentMethod?.trim().toLowerCase();
  return isPaymentMethodId(method) ? method : null;
}

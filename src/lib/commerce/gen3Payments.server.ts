import type { PaymentProviderId } from "@/config/paymentProviders";
import type { createClient } from "@aws-amplifygen3/backend-client-js";

type PaymentClient = ReturnType<typeof createClient>;

export type CapturedGen3Payment = {
  orderId: string;
  provider: PaymentProviderId;
  eventReference: string;
  paymentReference: string;
  /** Exact decimal amount in the order currency's major unit. */
  amount: string;
  currency: string;
};

/** Pass a service-role client and an already verified provider capture. */
export function recordGen3CapturedPayment(
  client: PaymentClient,
  capture: CapturedGen3Payment,
) {
  return client.rpc("record_order_payment", {
    target_id: capture.orderId,
    payment_provider: capture.provider,
    event_ref: capture.eventReference,
    payment_ref: capture.paymentReference,
    captured_amount: capture.amount,
    captured_currency: capture.currency,
  });
}

/** Read a bounded snapshot so failed rows cannot block the next page. */
export async function expireGen3PendingOrders(
  client: PaymentClient,
  pages: 1 | 4 = 1,
) {
  const pageSize = 25 * pages;
  const deadline = Date.now() + 30_000;
  const due = await client
    .from("commerce_orders")
    .select("id")
    .eq("status", "PENDING_PAYMENT")
    .lte("payment_due_at", new Date().toISOString())
    .order("payment_due_at")
    .order("id")
    .limit(pageSize + 1);
  if (due.error) throw due.error;

  let expired = 0;
  const failures: string[] = [];
  const orders = due.data ?? [];
  let attempted = 0;
  for (const order of orders.slice(0, pageSize)) {
    if (Date.now() >= deadline) break;
    attempted++;
    const result = await client.rpc("expire_pending_order", {
      target_id: order.id,
    });
    if (result.error) failures.push(order.id);
    else if (result.data === true) expired++;
  }

  return {
    expired,
    failures,
    hasMore: failures.length > 0 || attempted < orders.length,
  };
}

import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import {
  loadPayableOrder,
  payableOrderResponse,
} from "@/lib/commerce/loadPayableOrder.server";
import { readPaymentRuntime } from "@/lib/commerce/gen3PaymentRuntime.server";
import { recordGen3CapturedPayment } from "@/lib/commerce/gen3Payments.server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const runtime = await readPaymentRuntime("mock").catch(() => null);
  if (!runtime?.enabled) {
    return Response.json(
      { message: "Mock payments are disabled" },
      { status: 403 },
    );
  }
  const loaded = await loadPayableOrder(request, body ?? {});
  if (!payableOrderResponse(loaded)) return loaded;
  if (loaded.status !== "PENDING_PAYMENT") {
    return Response.json({ message: "Order is not payable" }, { status: 409 });
  }

  const client = createClientFromEnv({
    awsCredentialsProvider: fromNodeProviderChain(),
  });
  const recorded = await recordGen3CapturedPayment(client, {
    orderId: loaded.id,
    provider: "mock",
    eventReference: `mock-${loaded.id}`,
    paymentReference: `mock-${loaded.id}`,
    amount: loaded.total,
    currency: loaded.currency,
  });
  if (recorded.error) {
    return Response.json(
      { message: "Unable to record mock payment" },
      { status: 502 },
    );
  }
  return Response.json({ received: true });
}

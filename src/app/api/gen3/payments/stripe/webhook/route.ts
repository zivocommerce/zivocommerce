import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { readPaymentRuntime } from "@/lib/commerce/gen3PaymentRuntime.server";
import { verifyStripeSignature } from "@/lib/commerce/verifyStripeSignature";
import { recordGen3CapturedPayment } from "@/lib/commerce/gen3Payments.server";
import {
  GEN3_STRIPE_SOURCE,
  gen3StripeMajorUnits,
  ORDER_ID_PATTERN,
  parseGen3StripeCurrency,
} from "@/lib/commerce/gen3Stripe.server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const runtime = await readPaymentRuntime("stripe").catch(() => null);
  const secret = runtime?.webhookSecret ?? undefined;
  if (!secret || !process.env.AMPLIFY_BACKEND_URL) {
    return Response.json(
      { message: "Stripe webhook is unavailable" },
      { status: 503 },
    );
  }

  const raw = await request.text();
  if (
    !verifyStripeSignature(
      raw,
      request.headers.get("stripe-signature") ?? undefined,
      secret,
    )
  ) {
    return Response.json(
      { message: "Invalid Stripe signature" },
      { status: 400 },
    );
  }

  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return Response.json({ message: "Invalid Stripe event" }, { status: 400 });
  }

  const session = event?.data?.object;
  if (
    ![
      "checkout.session.completed",
      "checkout.session.async_payment_succeeded",
    ].includes(event?.type) ||
    session?.metadata?.source !== GEN3_STRIPE_SOURCE ||
    session?.mode !== "payment" ||
    session?.payment_status !== "paid"
  ) {
    return Response.json({ received: true });
  }

  const orderId = session.metadata.order_id;
  const currency = parseGen3StripeCurrency(session.currency);
  if (
    typeof orderId !== "string" ||
    !ORDER_ID_PATTERN.test(orderId) ||
    typeof event.id !== "string" ||
    typeof session.payment_intent !== "string" ||
    !currency ||
    !Number.isSafeInteger(session.amount_total) ||
    session.amount_total < 1
  ) {
    return Response.json(
      { message: "Invalid Stripe payment data" },
      { status: 400 },
    );
  }

  try {
    const client = createClientFromEnv({
      awsCredentialsProvider: fromNodeProviderChain(),
    });
    const result = await recordGen3CapturedPayment(client, {
      orderId,
      provider: "stripe",
      eventReference: event.id,
      paymentReference: session.payment_intent,
      amount: gen3StripeMajorUnits(session.amount_total),
      currency,
    });
    if (result.error) {
      return Response.json(
        { message: "Unable to record Stripe payment" },
        { status: 502 },
      );
    }
    return Response.json({ received: true });
  } catch {
    return Response.json(
      { message: "Unable to record Stripe payment" },
      { status: 502 },
    );
  }
}

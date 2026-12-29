import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { readPaymentRuntime } from "@/lib/commerce/gen3PaymentRuntime.server";
import { recordGen3CapturedPayment } from "@/lib/commerce/gen3Payments.server";
import { ORDER_ID_PATTERN } from "@/lib/commerce/gen3Stripe.server";

export const runtime = "nodejs";

function paypalBase(mode: string | undefined) {
  return mode === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

async function paypalToken(base: string, clientId: string, secret: string) {
  const response = await fetch(`${base}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      authorization: `Basic ${Buffer.from(`${clientId}:${secret}`).toString("base64")}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const body = await response.json();
  if (!response.ok || typeof body.access_token !== "string") {
    throw new Error("PayPal authentication failed");
  }
  return body.access_token as string;
}

export async function POST(request: Request) {
  const runtime = await readPaymentRuntime("paypal").catch(() => null);
  if (
    !runtime?.enabled ||
    !runtime.clientId ||
    !runtime.clientSecret ||
    !runtime.webhookId ||
    !process.env.AMPLIFY_BACKEND_URL
  ) {
    return Response.json(
      { message: "PayPal webhook is unavailable" },
      { status: 503 },
    );
  }

  const raw = await request.text();
  let event: {
    id?: unknown;
    event_type?: unknown;
    resource?: {
      id?: unknown;
      custom_id?: unknown;
      status?: unknown;
      amount?: { currency_code?: unknown; value?: unknown };
    };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return Response.json({ message: "Invalid PayPal event" }, { status: 400 });
  }

  try {
    const base = paypalBase(runtime.mode);
    const token = await paypalToken(
      base,
      runtime.clientId,
      runtime.clientSecret,
    );
    const verified = await fetch(
      `${base}/v1/notifications/verify-webhook-signature`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          auth_algo: request.headers.get("paypal-auth-algo"),
          cert_url: request.headers.get("paypal-cert-url"),
          transmission_id: request.headers.get("paypal-transmission-id"),
          transmission_sig: request.headers.get("paypal-transmission-sig"),
          transmission_time: request.headers.get("paypal-transmission-time"),
          webhook_id: runtime.webhookId,
          webhook_event: event,
        }),
      },
    );
    const verification = await verified.json();
    if (!verified.ok || verification.verification_status !== "SUCCESS") {
      return Response.json(
        { message: "Invalid PayPal signature" },
        { status: 400 },
      );
    }

    if (event.event_type !== "PAYMENT.CAPTURE.COMPLETED") {
      return Response.json({ received: true });
    }

    const captureId = event.resource?.id;
    if (typeof captureId !== "string") {
      return Response.json(
        { message: "Invalid PayPal payment data" },
        { status: 400 },
      );
    }

    const captureResponse = await fetch(
      `${base}/v2/payments/captures/${encodeURIComponent(captureId)}`,
      { headers: { authorization: `Bearer ${token}` } },
    );
    const capture = await captureResponse.json();
    const orderId = capture.custom_id;
    const amount = capture.amount?.value;
    const currency = capture.amount?.currency_code;
    if (
      !captureResponse.ok ||
      capture.status !== "COMPLETED" ||
      typeof orderId !== "string" ||
      !ORDER_ID_PATTERN.test(orderId) ||
      typeof amount !== "string" ||
      typeof currency !== "string" ||
      typeof event.id !== "string"
    ) {
      return Response.json(
        { message: "Invalid PayPal payment data" },
        { status: 400 },
      );
    }

    const client = createClientFromEnv({
      awsCredentialsProvider: fromNodeProviderChain(),
    });
    const result = await recordGen3CapturedPayment(client, {
      orderId,
      provider: "paypal",
      eventReference: event.id,
      paymentReference: captureId,
      amount,
      currency,
    });
    if (result.error) {
      return Response.json(
        { message: "Unable to record PayPal payment" },
        { status: 502 },
      );
    }
    return Response.json({ received: true });
  } catch {
    return Response.json(
      { message: "Unable to record PayPal payment" },
      { status: 502 },
    );
  }
}

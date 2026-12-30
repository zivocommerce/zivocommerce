import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import {
  loadPayableOrder,
  payableOrderResponse,
} from "@/lib/commerce/loadPayableOrder.server";
import { checkoutReturnUrl } from "@/lib/payment/checkoutReturnUrl.server";
import { readPaymentRuntime } from "@/lib/commerce/gen3PaymentRuntime.server";
import { recordGen3CapturedPayment } from "@/lib/commerce/gen3Payments.server";

export const runtime = "nodejs";

function paypalBase(mode: string | undefined) {
  return mode === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

function paypalAmount(value: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  return amount.toFixed(2);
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
  const body = await request.json().catch(() => null);
  const runtime = await readPaymentRuntime("paypal").catch(() => null);
  if (!runtime?.enabled || !runtime.clientId || !runtime.clientSecret) {
    return Response.json({ message: "PayPal is unavailable" }, { status: 503 });
  }
  const loaded = await loadPayableOrder(request, body ?? {});
  if (!payableOrderResponse(loaded)) return loaded;
  if (loaded.status !== "PENDING_PAYMENT") {
    return Response.json({ message: "Order is not payable" }, { status: 409 });
  }
  const amount = paypalAmount(loaded.total);
  if (!amount) {
    return Response.json(
      { message: "Order amount is unsupported by PayPal" },
      { status: 422 },
    );
  }

  try {
    const base = paypalBase(runtime.mode);
    const token = await paypalToken(
      base,
      runtime.clientId,
      runtime.clientSecret,
    );
    const redirect = await checkoutReturnUrl(request);
    const created = await fetch(`${base}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        intent: "CAPTURE",
        application_context: redirect
          ? {
              return_url: redirect,
              cancel_url: redirect,
            }
          : undefined,
        purchase_units: [
          {
            custom_id: loaded.id,
            amount: { currency_code: loaded.currency, value: amount },
          },
        ],
      }),
    });
    const order = await created.json();
    const url = order.links?.find(
      (link: { rel?: string; href?: string }) => link.rel === "approve",
    )?.href;
    if (
      !created.ok ||
      typeof order.id !== "string" ||
      typeof url !== "string"
    ) {
      return Response.json(
        { message: "Unable to start PayPal" },
        { status: 502 },
      );
    }
    return Response.json({ id: order.id, url });
  } catch {
    return Response.json(
      { message: "Unable to start PayPal" },
      { status: 502 },
    );
  }
}

export async function PUT(request: Request) {
  const body = await request.json().catch(() => null);
  const runtime = await readPaymentRuntime("paypal").catch(() => null);
  if (!runtime?.enabled || !runtime.clientId || !runtime.clientSecret) {
    return Response.json({ message: "PayPal is unavailable" }, { status: 503 });
  }
  if (typeof body?.paypalOrderId !== "string") {
    return Response.json({ message: "Invalid PayPal order" }, { status: 400 });
  }
  const loaded = await loadPayableOrder(request, body);
  if (!payableOrderResponse(loaded)) return loaded;

  try {
    const base = paypalBase(runtime.mode);
    const token = await paypalToken(
      base,
      runtime.clientId,
      runtime.clientSecret,
    );
    const captured = await fetch(
      `${base}/v2/checkout/orders/${encodeURIComponent(body.paypalOrderId)}/capture`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
      },
    );
    const result = await captured.json();
    const capture = result.purchase_units?.[0]?.payments?.captures?.[0];
    const customId = result.purchase_units?.[0]?.custom_id;
    const amount = paypalAmount(loaded.total);
    if (
      !captured.ok ||
      result.status !== "COMPLETED" ||
      customId !== loaded.id ||
      !amount ||
      capture?.amount?.currency_code !== loaded.currency ||
      capture?.amount?.value !== amount ||
      typeof capture?.id !== "string"
    ) {
      return Response.json(
        { message: "PayPal capture was not completed" },
        { status: 409 },
      );
    }
    const client = createClientFromEnv({
      awsCredentialsProvider: fromNodeProviderChain(),
    });
    const recorded = await recordGen3CapturedPayment(client, {
      orderId: loaded.id,
      provider: "paypal",
      eventReference: capture.id,
      paymentReference: capture.id,
      amount: loaded.total,
      currency: loaded.currency,
    });
    if (recorded.error) {
      return Response.json(
        { message: "Unable to record PayPal payment" },
        { status: 502 },
      );
    }
    return Response.json({ received: true });
  } catch {
    return Response.json(
      { message: "Unable to capture PayPal payment" },
      { status: 502 },
    );
  }
}

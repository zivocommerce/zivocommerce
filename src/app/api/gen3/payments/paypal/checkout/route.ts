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
  if (
    loaded.status !== "PENDING_PAYMENT" ||
    !(Date.parse(loaded.paymentDueAt) > Date.now())
  ) {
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

type Money = { currency_code?: string; value?: string };
type PayPalOrder = {
  id?: string;
  status?: string;
  purchase_units?: {
    custom_id?: string;
    amount?: Money;
    payments?: {
      captures?: {
        id?: string;
        status?: string;
        custom_id?: string;
        amount?: Money;
      }[];
    };
  }[];
};

function pending() {
  return Response.json({ received: false }, { status: 202 });
}

export async function PUT(request: Request) {
  const body = await request.json().catch(() => null);
  const loaded = await loadPayableOrder(request, body ?? {});
  if (!payableOrderResponse(loaded)) return loaded;
  if (loaded.status === "PAID") return Response.json({ received: true });
  // Status probes never contact PayPal or initiate a capture.
  if (body?.checkOnly === true) {
    return loaded.status === "PENDING_PAYMENT" &&
      Date.parse(loaded.paymentDueAt) > Date.now()
      ? pending()
      : Response.json({ received: false, closed: true });
  }
  if (
    loaded.status !== "PENDING_PAYMENT" ||
    !(Date.parse(loaded.paymentDueAt) > Date.now())
  ) {
    return Response.json({ message: "Order is not payable" }, { status: 409 });
  }
  const id = body.paypalOrderId;
  if (typeof id !== "string" || !/^[A-Za-z0-9-]{1,30}$/.test(id)) {
    return Response.json({ message: "Invalid PayPal order" }, { status: 400 });
  }
  const runtime = await readPaymentRuntime("paypal").catch(() => null);
  if (!runtime?.enabled || !runtime.clientId || !runtime.clientSecret) {
    return Response.json({ message: "PayPal is unavailable" }, { status: 503 });
  }

  const expected = paypalAmount(loaded.total);
  const matches = (money?: Money) =>
    !!expected &&
    money?.currency_code === loaded.currency &&
    typeof money.value === "string" &&
    /^\d+(?:\.\d{1,2})?$/.test(money.value) &&
    paypalAmount(money.value) === expected;
  let stage = "token";
  try {
    const base = paypalBase(runtime.mode);
    const token = await paypalToken(
      base,
      runtime.clientId,
      runtime.clientSecret,
    );
    const url = base + "/v2/checkout/orders/" + id;
    const authorization = "Bearer " + token;
    const readOrder = async (): Promise<PayPalOrder> => {
      const response = await fetch(url, {
        headers: { authorization },
        cache: "no-store",
      });
      if (!response.ok) throw new Error("PayPal order unavailable");
      return response.json();
    };
    stage = "verify-order";
    let result = await readOrder();
    const unit = result.purchase_units?.[0];
    if (
      result.id !== id ||
      result.purchase_units?.length !== 1 ||
      unit?.custom_id !== loaded.id ||
      !matches(unit.amount)
    ) {
      console.warn("PayPal order mismatch", { orderId: loaded.id });
      return Response.json(
        { message: "PayPal order mismatch" },
        { status: 409 },
      );
    }
    // Bind the approval to this shop order before moving money. A repeated
    // callback can already have a capture, in which case only reconcile it.
    if (result.status === "APPROVED" && !unit.payments?.captures?.length) {
      // Another checkout or webhook may have settled the order during the PayPal lookup.
      const latest = await loadPayableOrder(request, body);
      if (!payableOrderResponse(latest)) return latest;
      if (latest.status === "PAID") return Response.json({ received: true });
      if (
        latest.status !== "PENDING_PAYMENT" ||
        !(Date.parse(latest.paymentDueAt) > Date.now()) ||
        latest.currency !== loaded.currency ||
        paypalAmount(latest.total) !== expected
      )
        return pending();
      stage = "capture";
      const response = await fetch(url + "/capture", {
        method: "POST",
        headers: {
          authorization,
          "content-type": "application/json",
          Prefer: "return=representation",
          "PayPal-Request-Id": "capture-" + id,
        },
        body: "{}",
      }).catch(() => null);
      const data = response ? await response.json().catch(() => null) : null;
      if (
        response?.ok &&
        data?.purchase_units?.[0]?.payments?.captures?.[0]?.id
      ) {
        result = data;
      } else {
        console.warn("Rechecking PayPal capture", {
          orderId: loaded.id,
          status: response?.status,
          debugId: response?.headers.get("paypal-debug-id"),
        });
        stage = "reconcile";
        result = await readOrder();
        if (
          response?.status === 422 &&
          data?.details?.[0]?.issue === "INSTRUMENT_DECLINED" &&
          result.id === id &&
          result.status === "APPROVED" &&
          !result.purchase_units?.[0]?.payments?.captures?.length
        )
          return Response.json({ received: false, declined: true });
      }
    }
    const finalUnit = result.purchase_units?.[0];
    const captures = finalUnit?.payments?.captures;
    const capture = captures?.[0];
    if (
      result.id !== id ||
      result.purchase_units?.length !== 1 ||
      (finalUnit?.custom_id != null && finalUnit.custom_id !== loaded.id) ||
      (capture?.custom_id != null && capture.custom_id !== loaded.id) ||
      captures?.length !== 1 ||
      result.status !== "COMPLETED" ||
      capture?.status !== "COMPLETED" ||
      !matches(capture.amount) ||
      typeof capture.id !== "string" ||
      !capture.id
    ) {
      console.warn("PayPal confirmation pending", {
        orderId: loaded.id,
        orderStatus: result.status,
        captureStatus: capture?.status,
      });
      return pending();
    }
    stage = "record";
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
    if (recorded.error || recorded.data !== "APPLIED") {
      console.warn("PayPal payment requires review", { orderId: loaded.id });
      return pending();
    }
    return Response.json({ received: true });
  } catch {
    console.warn("PayPal confirmation unavailable", {
      orderId: loaded.id,
      stage,
    });
    return pending();
  }
}

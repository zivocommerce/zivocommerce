import { readRuntimeSecret } from "@/lib/config/runtimeSecrets.server";
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { PAYMENT_CONFIG_KEYS } from "@/config/paymentProviders";
import {
  loadPayableOrder,
  payableOrderResponse,
} from "@/lib/commerce/loadPayableOrder.server";
import { checkoutReturnUrl } from "@/lib/payment/checkoutReturnUrl.server";
import { readPaymentRuntime } from "@/lib/commerce/gen3PaymentRuntime.server";
import {
  GEN3_STRIPE_SOURCE,
  gen3StripeCurrencyCode,
  gen3StripeMinorUnits,
  parseGen3StripeCurrency,
} from "@/lib/commerce/gen3Stripe.server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const [runtime, redirect] = await Promise.all([
    readPaymentRuntime("stripe").catch(() => null),
    checkoutReturnUrl(request),
  ]);
  const key = runtime?.secretKey;
  if (
    !runtime?.enabled ||
    !key ||
    !redirect ||
    !process.env.AMPLIFY_BACKEND_URL
  ) {
    return Response.json(
      { message: "Stripe Checkout is unavailable" },
      { status: 503 },
    );
  }

  try {
    const loaded = await loadPayableOrder(request, body ?? {});
    if (!payableOrderResponse(loaded)) return loaded;
    const expiresAt = Math.floor(Date.parse(loaded.paymentDueAt) / 1000);
    if (
      loaded.status !== "PENDING_PAYMENT" ||
      !Number.isFinite(expiresAt) ||
      expiresAt - Math.floor(Date.now() / 1000) < 31 * 60
    ) {
      return Response.json(
        { message: "Order no longer eligible for Stripe Checkout" },
        { status: 409 },
      );
    }

    const currency = parseGen3StripeCurrency(loaded.currency);
    const minor = currency
      ? gen3StripeMinorUnits(loaded.total, currency)
      : null;
    if (!currency || minor === null) {
      return Response.json(
        { message: "Order amount is unsupported by Stripe Checkout" },
        { status: 422 },
      );
    }

    const live = runtime.mode === "live";
    let publishableKey = readRuntimeSecret(
      live ? "stripeLivePublishableKey" : "stripeTestPublishableKey",
    );
    if (!publishableKey) {
      const keyName = live
        ? PAYMENT_CONFIG_KEYS.stripeLivePublishableKey
        : PAYMENT_CONFIG_KEYS.stripeTestPublishableKey;
      const config = await createClientFromEnv({
        awsCredentialsProvider: fromNodeProviderChain(),
      }).rpc("read_storefront_config", { requested_keys: [keyName] });
      publishableKey = ((config.data ?? {}) as Record<string, string>)[
        keyName
      ]?.trim();
    }
    if (!publishableKey?.startsWith(live ? "pk_live_" : "pk_test_")) {
      return Response.json(
        { message: "Stripe Checkout is unavailable" },
        { status: 503 },
      );
    }

    const joiner = redirect.includes("?") ? "&" : "?";
    const returnUrl = `${redirect}${joiner}orderId=${encodeURIComponent(loaded.id)}&paid=stripe&session_id={CHECKOUT_SESSION_ID}`;
    const form = new URLSearchParams({
      mode: "payment",
      ui_mode: "embedded_page",
      "allowed_payment_method_types[0]": "card",
      "adaptive_pricing[enabled]": "false",
      "line_items[0][price_data][currency]": gen3StripeCurrencyCode(currency),
      "line_items[0][price_data][unit_amount]": String(minor),
      "line_items[0][price_data][product_data][name]": "zivocommerce order",
      "line_items[0][quantity]": "1",
      "metadata[source]": GEN3_STRIPE_SOURCE,
      "metadata[order_id]": loaded.id,
      expires_at: String(expiresAt),
    });
    const upstream = await fetch(
      "https://api.stripe.com/v1/checkout/sessions",
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${key}`,
          "content-type": "application/x-www-form-urlencoded",
          "Stripe-Version": "2026-12-16.endive",
          "idempotency-key": `zivocommerce-gen3-embedded-${loaded.id}`,
        },
        body: `${form.toString()}&return_url=${encodeURIComponent(returnUrl).replace("%7BCHECKOUT_SESSION_ID%7D", "{CHECKOUT_SESSION_ID}")}`,
      },
    );
    const session = await upstream.json();
    if (!upstream.ok || typeof session?.client_secret !== "string") {
      // Stripe messages can contain supplied values. Log diagnostic identifiers only.
      const field = (value: unknown) =>
        typeof value === "string" && /^[a-zA-Z0-9_.[\]-]{1,100}$/.test(value)
          ? value
          : undefined;
      console.error("Stripe Checkout session creation failed", {
        status: upstream.status,
        requestId: field(upstream.headers.get("request-id")),
        type: field(session?.error?.type),
        code: field(session?.error?.code),
        param: field(session?.error?.param),
      });
      return Response.json(
        { message: "Unable to create Stripe Checkout session" },
        { status: 502 },
      );
    }
    return Response.json(
      {
        clientSecret: session.client_secret,
        publishableKey,
        mode: runtime.mode === "live" ? "live" : "test",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { message: "Unable to start Stripe Checkout" },
      { status: 502 },
    );
  }
}

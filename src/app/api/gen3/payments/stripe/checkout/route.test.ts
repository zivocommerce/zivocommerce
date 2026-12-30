import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

vi.mock("@/lib/commerce/gen3PaymentRuntime.server", () => ({
  readPaymentRuntime: async () => ({
    enabled: true,
    mode: "test",
    secretKey: "sk_test_dummy",
  }),
}));
vi.mock("@/lib/commerce/loadPayableOrder.server", () => ({
  loadPayableOrder: async () => ({
    id: "test-order",
    status: "PENDING_PAYMENT",
    paymentDueAt: new Date(Date.now() + 7200000).toISOString(),
    total: "15.00",
    currency: "USD",
  }),
  payableOrderResponse: () => true,
}));
const request = () =>
  new Request("https://shop.example/api/gen3/payments/stripe/checkout", {
    method: "POST",
    body: "{}",
  });
beforeEach(() => {
  vi.stubEnv("AMPLIFY_BACKEND_URL", "https://backend.example");
  vi.stubEnv("STRIPE_TEST_PUBLISHABLE_KEY", "pk_test_dummy");
  vi.stubEnv("GEN3_CHECKOUT_RETURN_URL", "https://shop.example/checkout");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
it("posts a form for a versioned embedded Checkout session", async () => {
  const send = vi.fn(async (input: string, init: RequestInit) => {
    const outgoing = new Request(input, init);
    expect(outgoing.headers.get("content-type")).toBe(
      "application/x-www-form-urlencoded",
    );
    expect(outgoing.headers.get("stripe-version")).toBe("2026-12-16.endive");
    const form = await outgoing.formData();
    expect(form.get("ui_mode")).toBe("embedded_page");
    expect(form.get("allowed_payment_method_types[0]")).toBe("card");
    expect(form.get("payment_method_types[0]")).toBeNull();
    expect(form.get("return_url")).toBe(
      "https://shop.example/checkout?orderId=test-order&paid=stripe&session_id={CHECKOUT_SESSION_ID}",
    );
    expect(form.get("line_items[0][price_data][unit_amount]")).toBe("1500");
    return Response.json({ client_secret: "cs_fixture" });
  });
  vi.stubGlobal("fetch", send);
  const response = await POST(request());
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    clientSecret: "cs_fixture",
    publishableKey: "pk_test_dummy",
    mode: "test",
  });
});
it("keeps Stripe error details out of the response and sensitive messages out of logs", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", async () =>
    Response.json(
      {
        error: {
          type: "invalid_request_error",
          param: "ui_mode",
          message: "private-value",
        },
      },
      { status: 400, headers: { "request-id": "req_fixture" } },
    ),
  );
  const response = await POST(request());
  expect(response.status).toBe(502);
  expect(await response.text()).not.toMatch(/private-value|req_fixture/);
  expect(log).toHaveBeenCalledWith(
    expect.any(String),
    expect.objectContaining({
      status: 400,
      requestId: "req_fixture",
      param: "ui_mode",
    }),
  );
  expect(JSON.stringify(log.mock.calls)).not.toContain("private-value");
});

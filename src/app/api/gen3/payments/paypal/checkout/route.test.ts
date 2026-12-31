import { vi, it, expect, beforeEach, afterEach } from "vitest";
import { PUT } from "./route";
const mocks = vi.hoisted(() => ({ load: vi.fn(), record: vi.fn() }));
vi.mock("@/lib/commerce/loadPayableOrder.server", () => ({
  loadPayableOrder: mocks.load,
  payableOrderResponse: (x: unknown) => !(x instanceof Response),
}));
vi.mock("@/lib/commerce/gen3PaymentRuntime.server", () => ({
  readPaymentRuntime: async () => ({
    enabled: true,
    clientId: "test",
    clientSecret: "test",
  }),
}));
vi.mock("@aws-amplifygen3/backend-client-js", () => ({
  createClientFromEnv: () => ({}),
}));
vi.mock("@/lib/commerce/gen3Payments.server", () => ({
  recordGen3CapturedPayment: mocks.record,
}));
const shop = {
  id: "shop",
  total: "937",
  currency: "USD",
  status: "PENDING_PAYMENT",
  paymentDueAt: "2099-01-01",
};
const amount = { currency_code: "USD", value: "937.00" };
const unit = { custom_id: "shop", amount };
const approved = { id: "PP1", status: "APPROVED", purchase_units: [unit] };
const capture = { id: "CAP1", status: "COMPLETED", amount };
const completed = {
  ...approved,
  status: "COMPLETED",
  purchase_units: [{ ...unit, payments: { captures: [capture] } }],
};
const send = vi.fn();
const run = (body: unknown = { paypalOrderId: "PP1" }) =>
  PUT(
    new Request("https://shop.example", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  );
beforeEach(() => {
  vi.stubGlobal("fetch", send);
  send
    .mockReset()
    .mockResolvedValueOnce(Response.json({ access_token: "mock" }));
  mocks.load.mockReset().mockResolvedValue(shop);
  mocks.record.mockReset().mockResolvedValue({ data: "APPLIED" });
});
afterEach(() => vi.unstubAllGlobals());
it("checks ownership and reads status without capturing, even after a webhook", async () => {
  mocks.load.mockResolvedValueOnce(new Response(null, { status: 403 }));
  expect((await run({ checkOnly: true })).status).toBe(403);
  expect((await run({ checkOnly: true })).status).toBe(202);
  mocks.load.mockResolvedValue({ ...shop, status: "PAID" });
  expect(await (await run()).json()).toEqual({ received: true });
  expect(send).not.toHaveBeenCalled();
});
it("checks the approved order and accepts a completed capture without repeated custom_id", async () => {
  send.mockResolvedValueOnce(Response.json(approved)).mockResolvedValueOnce(
    Response.json({
      ...completed,
      purchase_units: [{ payments: { captures: [capture] } }],
    }),
  );
  expect(await (await run()).json()).toEqual({ received: true });
  expect(send.mock.calls[2][1].headers).toMatchObject({
    "PayPal-Request-Id": "capture-PP1",
    Prefer: "return=representation",
  });
  expect(mocks.record).toHaveBeenCalledWith(
    {},
    expect.objectContaining({ paymentReference: "CAP1", orderId: "shop" }),
  );
});
it.each(["timeout", "minimal", "already captured"])(
  "only reads after %s",
  async (kind) => {
    send.mockResolvedValueOnce(Response.json(approved));
    if (kind === "timeout") send.mockRejectedValueOnce(new Error("network"));
    else
      send.mockResolvedValueOnce(
        Response.json(
          { id: "PP1" },
          { status: kind === "minimal" ? 201 : 422 },
        ),
      );
    send.mockResolvedValueOnce(Response.json(completed));
    expect(await (await run()).json()).toEqual({ received: true });
    expect(
      send.mock.calls.filter(([url]) => url.endsWith("/capture")),
    ).toHaveLength(1);
  },
);
it("does not capture another order", async () => {
  send.mockResolvedValueOnce(
    Response.json({
      ...approved,
      purchase_units: [{ ...unit, custom_id: "other" }],
    }),
  );
  expect((await run()).status).toBe(409);
  expect(send).toHaveBeenCalledTimes(2);
});
it.each([
  { status: "PENDING" },
  { custom_id: "other" },
  { amount: { ...amount, value: "1.00" } },
  { amount: { ...amount, currency_code: "EUR" } },
])("does not credit an unverified capture %j", async (fields) => {
  send.mockResolvedValueOnce(
    Response.json({
      ...completed,
      purchase_units: [
        { ...unit, payments: { captures: [{ ...capture, ...fields }] } },
      ],
    }),
  );
  expect((await run()).status).toBe(202);
  expect(mocks.record).not.toHaveBeenCalled();
  expect(send).toHaveBeenCalledTimes(2);
});
it("does not present a review receipt as paid", async () => {
  send.mockResolvedValueOnce(Response.json(completed));
  mocks.record.mockResolvedValueOnce({ data: "REVIEW_ORDER_CLOSED" });
  expect((await run()).status).toBe(202);
  expect(send).toHaveBeenCalledTimes(2);
});
it("stops before capture when the webhook arrives during verification", async () => {
  mocks.load
    .mockResolvedValueOnce(shop)
    .mockResolvedValueOnce({ ...shop, status: "PAID" });
  send.mockResolvedValueOnce(Response.json(approved));
  expect(await (await run()).json()).toEqual({ received: true });
  expect(send).toHaveBeenCalledTimes(2);
});
it("permits a retry after an explicit instrument decline and no capture", async () => {
  send
    .mockResolvedValueOnce(Response.json(approved))
    .mockResolvedValueOnce(
      Response.json(
        { details: [{ issue: "INSTRUMENT_DECLINED" }] },
        { status: 422 },
      ),
    )
    .mockResolvedValueOnce(Response.json(approved));
  expect(await (await run()).json()).toEqual({
    received: false,
    declined: true,
  });
  expect(mocks.record).not.toHaveBeenCalled();
});

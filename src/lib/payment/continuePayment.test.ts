import { describe, expect, it } from "vitest";
import {
  getContinuePaymentPath,
  isOrderAwaitingPayment,
} from "./continuePayment";

const pendingPaypal = {
  id: "ord-1",
  status: "PENDING_PAYMENT",
  paymentStatus: "PENDING",
  paymentMethod: "paypal",
};

describe("isOrderAwaitingPayment", () => {
  it("includes unpaid PayPal, Stripe, and mock orders", () => {
    expect(isOrderAwaitingPayment(pendingPaypal)).toBe(true);
    expect(
      isOrderAwaitingPayment({ ...pendingPaypal, paymentMethod: "stripe" }),
    ).toBe(true);
    expect(
      isOrderAwaitingPayment({ ...pendingPaypal, paymentMethod: "mock" }),
    ).toBe(true);
  });

  it("skips paid or cancelled orders", () => {
    expect(
      isOrderAwaitingPayment({
        ...pendingPaypal,
        status: "PROCESSING",
        paymentStatus: "PAID",
      }),
    ).toBe(false);
  });
});

describe("getContinuePaymentPath", () => {
  it("reopens the payment page for the method chosen at checkout", () => {
    expect(getContinuePaymentPath("ord-1", "paypal")).toBe(
      "/checkout?step=payment&orderId=ord-1&method=paypal",
    );
    expect(getContinuePaymentPath("ord-1", "stripe")).toBe(
      "/checkout?step=payment&orderId=ord-1&method=stripe",
    );
  });
});

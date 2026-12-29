import { describe, expect, it } from "vitest";
import { resolveGuestOrderCreateResult } from "./guestOrderAccess";

describe("resolveGuestOrderCreateResult", () => {
  it("keeps the token from a new guest order", () => {
    expect(
      resolveGuestOrderCreateResult(
        {
          orderId: "order-1",
          orderNumber: "ORD-1",
          total: 20,
          guestAccessToken: "raw-token",
        },
        null,
      ),
    ).toEqual({
      status: "ready",
      orderId: "order-1",
      orderNumber: "ORD-1",
      total: 20,
      discount: undefined,
      guestAccessToken: "raw-token",
    });
  });

  it("reuses a token this browser already stored for the same order", () => {
    expect(
      resolveGuestOrderCreateResult(
        { orderId: "order-1", idempotentReplay: true },
        "saved-token",
      ),
    ).toMatchObject({
      status: "ready",
      guestAccessToken: "saved-token",
    });
  });

  it("stops payment when a replay has no recoverable token", () => {
    expect(
      resolveGuestOrderCreateResult(
        { orderId: "order-1", idempotentReplay: true },
        null,
      ),
    ).toEqual({ status: "missing-token" });
  });
});

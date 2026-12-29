import { describe, expect, it } from "vitest";
import {
  parseCouponErrorCode,
  resolveCouponErrorMessage,
} from "./resolveCouponErrorMessage";

describe("resolveCouponErrorMessage", () => {
  const t = (key: string) => `i18n:${key}`;

  it("maps known coupon error codes to i18n keys", () => {
    expect(resolveCouponErrorMessage("INVALID_COUPON", t)).toBe(
      "i18n:settle.voucherFaults.INVALID_COUPON",
    );
    expect(resolveCouponErrorMessage("COUPON_MIN_ORDER", t)).toBe(
      "i18n:settle.voucherFaults.COUPON_MIN_ORDER",
    );
  });

  it("falls back for unknown or empty messages", () => {
    expect(resolveCouponErrorMessage("weird", t)).toBe("weird");
    expect(resolveCouponErrorMessage(undefined, t)).toBe(
      "i18n:settle.voucherFaults.VALIDATION_FAILED",
    );
  });
});

describe("parseCouponErrorCode", () => {
  it("reads code from JSON payloads and plain strings", () => {
    expect(parseCouponErrorCode('{"code":"COUPON_EXPIRED"}')).toBe(
      "COUPON_EXPIRED",
    );
    expect(parseCouponErrorCode("COUPON_INACTIVE")).toBe("COUPON_INACTIVE");
    expect(parseCouponErrorCode(undefined)).toBeUndefined();
  });
});

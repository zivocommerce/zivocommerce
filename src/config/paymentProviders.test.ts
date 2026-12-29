import { describe, expect, it } from "vitest";
import {
  PAYMENT_METHODS,
  PAYMENT_PROVIDERS,
  isMockPaymentMethod,
  paymentMethodToProvider,
  paypalSecretLooksLikeClientId,
  validatePaymentMode,
  validateStripePublishableKey,
  validateStripeSecretKey,
} from "./paymentProviders";

describe("paymentProviders helpers", () => {
  it("limits checkout and providers to the supported payment methods", () => {
    expect(PAYMENT_METHODS).toEqual(["mock", "stripe", "paypal"]);
    expect(PAYMENT_PROVIDERS).toEqual(PAYMENT_METHODS);
  });

  it("maps order paymentMethod to provider", () => {
    expect(paymentMethodToProvider("mock")).toBe("mock");
    expect(paymentMethodToProvider("stripe")).toBe("stripe");
    expect(paymentMethodToProvider("card")).toBeNull();
  });

  it("detects mock method", () => {
    expect(isMockPaymentMethod("mock")).toBe(true);
  });

  it("validates mode", () => {
    expect(validatePaymentMode("test")).toBe(true);
    expect(validatePaymentMode("live")).toBe(true);
    expect(validatePaymentMode("sandbox")).toBe(false);
  });

  it("accepts empty or correctly prefixed Stripe keys", () => {
    expect(validateStripePublishableKey("test", "")).toBe(true);
    expect(validateStripePublishableKey("test", "pk_test_abc")).toBe(true);
    expect(validateStripePublishableKey("test", "pk_live_abc")).toBe(false);
    expect(validateStripeSecretKey("live", "sk_live_abc")).toBe(true);
    expect(validateStripeSecretKey("live", "sk_test_abc")).toBe(false);
  });

  it("rejects a PayPal Client ID pasted into the secret field", () => {
    const clientId = `A${"x".repeat(70)}`;
    expect(paypalSecretLooksLikeClientId(clientId, clientId)).toBe(true);
    expect(paypalSecretLooksLikeClientId(clientId)).toBe(true);
    expect(paypalSecretLooksLikeClientId("E-not-a-client-id-secret")).toBe(
      false,
    );
  });
});

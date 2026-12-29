import { describe, expect, it } from "vitest";
import {
  buildStripeWebhookUrl,
  resolvePaymentWebhookOrigin,
} from "./stripeWebhookUrl";
describe("Stripe webhook URL", () => {
  it("prefers the configured site URL over the browser origin", () => {
    const amplify = "https://main.d1.amplifyapp.com";
    expect(resolvePaymentWebhookOrigin("https://shop.example/", amplify)).toBe(
      "https://shop.example",
    );
    expect(resolvePaymentWebhookOrigin("", amplify)).toBe(amplify);
    expect(resolvePaymentWebhookOrigin("shop.example", amplify)).toBe(amplify);
    expect(resolvePaymentWebhookOrigin(undefined, "")).toBe("");
  });

  it("targets the Gen 3 webhook route", () => {
    expect(buildStripeWebhookUrl("https://shop.example/")).toBe(
      "https://shop.example/api/gen3/payments/stripe/webhook",
    );
    expect(buildStripeWebhookUrl(null)).toBe(
      "/api/gen3/payments/stripe/webhook",
    );
  });
});

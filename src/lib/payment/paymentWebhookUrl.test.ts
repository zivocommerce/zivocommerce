import { describe, expect, it } from "vitest";
import {
  buildPaymentWebhookUrl,
  resolvePaymentWebhookOrigin,
} from "./paymentWebhookUrl";
describe("Payment webhook URL", () => {
  it("prefers the configured site URL over the browser origin", () => {
    const amplify = "https://main.d1.amplifyapp.com";
    expect(resolvePaymentWebhookOrigin("https://shop.example/", amplify)).toBe(
      "https://shop.example",
    );
    expect(resolvePaymentWebhookOrigin("", amplify)).toBe(amplify);
    expect(resolvePaymentWebhookOrigin("shop.example", amplify)).toBe(amplify);
    expect(resolvePaymentWebhookOrigin(undefined, "")).toBe("");
  });

  it.each(["stripe", "paypal"] as const)(
    "targets the %s webhook route",
    (provider) => {
      expect(buildPaymentWebhookUrl(provider, "https://shop.example/")).toBe(
        `https://shop.example/api/gen3/payments/${provider}/webhook`,
      );
      expect(buildPaymentWebhookUrl(provider, null)).toBe(
        `/api/gen3/payments/${provider}/webhook`,
      );
    },
  );
});

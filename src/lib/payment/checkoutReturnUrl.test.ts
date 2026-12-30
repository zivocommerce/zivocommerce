import { afterEach, expect, it, vi } from "vitest";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
import { checkoutReturnUrl } from "./checkoutReturnUrl.server";

vi.mock("@/lib/config/fetchPublicConfig", () => ({
  fetchPublicConfig: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it("keeps the explicit return URL without reading site settings", async () => {
  const url = "https://shop.example/en/checkout?source=store";
  vi.stubEnv("GEN3_CHECKOUT_RETURN_URL", url);
  expect(await checkoutReturnUrl()).toBe(url);
  expect(fetchPublicConfig).not.toHaveBeenCalled();
});

it("uses the configured storefront origin when the override is blank", async () => {
  vi.stubEnv("GEN3_CHECKOUT_RETURN_URL", " ");
  vi.mocked(fetchPublicConfig).mockResolvedValue({
    "site.url": "https://demo.example/",
  });
  expect(await checkoutReturnUrl()).toBe("https://demo.example/checkout");
});

it("returns the shopper to the storefront that started checkout", async () => {
  vi.stubEnv("GEN3_CHECKOUT_RETURN_URL", undefined);
  vi.mocked(fetchPublicConfig).mockResolvedValue({
    "site.url": "https://zivocommerce.com",
  });
  const request = new Request(
    "https://zivo-commerce.amplify.app/api/gen3/payments/stripe/checkout",
    {
      method: "POST",
      headers: {
        origin: "https://zivo-commerce.amplify.app",
        "sec-fetch-site": "same-origin",
      },
    },
  );
  expect(await checkoutReturnUrl(request)).toBe(
    "https://zivo-commerce.amplify.app/checkout",
  );
  expect(fetchPublicConfig).not.toHaveBeenCalled();
});

it("ignores a cross-site origin and keeps the configured storefront", async () => {
  vi.stubEnv("GEN3_CHECKOUT_RETURN_URL", undefined);
  vi.mocked(fetchPublicConfig).mockResolvedValue({
    "site.url": "https://demo.example/",
  });
  const request = new Request(
    "https://zivo-commerce.amplify.app/api/gen3/payments/stripe/checkout",
    {
      method: "POST",
      headers: {
        origin: "https://evil.example",
        "sec-fetch-site": "cross-site",
      },
    },
  );
  expect(await checkoutReturnUrl(request)).toBe(
    "https://demo.example/checkout",
  );
});

it.each(["", "invalid", "javascript:alert(1)", "https://user@shop.example"])(
  "ignores an invalid site URL %s",
  async (url) => {
    vi.stubEnv("GEN3_CHECKOUT_RETURN_URL", undefined);
    vi.mocked(fetchPublicConfig).mockResolvedValue({ "site.url": url });
    expect(await checkoutReturnUrl()).toBeUndefined();
  },
);

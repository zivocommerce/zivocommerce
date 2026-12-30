import { afterEach, expect, it, vi } from "vitest";
import { GET } from "./route";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
vi.mock("@/lib/config/fetchPublicConfig", () => ({
  fetchPublicConfig: vi.fn(),
}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});
function read(provider: string) {
  return GET(
    new Request(
      "https://example.org/api/gen3/checkout-config?provider=" + provider,
    ),
  );
}
it("returns only the active PayPal ID and mode", async () => {
  vi.stubEnv("PAYPAL_LIVE_CLIENT_SECRET", "never-return");
  vi.stubEnv("PAYPAL_LIVE_CLIENT_ID", "live-id");
  vi.stubEnv("PAYPAL_TEST_CLIENT_ID", "test-id");
  vi.mocked(fetchPublicConfig).mockResolvedValue({
    "payment.paypal.mode": "live",
    "payment.paypal.live.client_id": "old",
  });
  expect(await (await read("paypal")).json()).toEqual({
    live: true,
    clientId: "live-id",
  });
});
it("keeps legacy public IDs when no override is set", async () => {
  vi.stubEnv("PAYPAL_TEST_CLIENT_ID", undefined);
  vi.mocked(fetchPublicConfig).mockResolvedValue({
    "payment.paypal.test.client_id": "legacy",
  });
  expect(await (await read("paypal")).json()).toEqual({
    live: false,
    clientId: "legacy",
  });
});
it("only returns the public Turnstile key and enablement", async () => {
  vi.stubEnv("TURNSTILE_SITE_KEY", "public");
  vi.stubEnv("TURNSTILE_SECRET", "private");
  vi.mocked(fetchPublicConfig).mockResolvedValue({
    "auth.turnstile.enabled": "true",
  });
  expect(await (await read("turnstile")).json()).toEqual({
    enabled: true,
    siteKey: "public",
  });
  expect((await read("TURNSTILE_SECRET")).status).toBe(400);
});

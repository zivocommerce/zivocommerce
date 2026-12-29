import { afterEach, describe, expect, it, vi } from "vitest";
import { getActivePromotions } from "./promotions";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getActivePromotions", () => {
  it("does not swallow the prerender dynamic-usage signal", async () => {
    vi.stubEnv("AMPLIFY_BACKEND_URL", "https://backend.example");
    vi.stubEnv("AMPLIFY_BACKEND_PUBLISHABLE_KEY", "publishable");
    const signal = Object.assign(new Error("dynamic"), {
      digest: "DYNAMIC_SERVER_USAGE",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw signal;
      }),
    );

    await expect(getActivePromotions()).rejects.toBe(signal);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPublicConfig } from "./fetchPublicConfig";

const mock = vi.hoisted(() => ({
  rpc: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock("@aws-amplifygen3/backend-client-js", () => ({
  createClient: mock.createClient,
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("Gen 3 storefront configuration", () => {
  it("returns defaults without making a backend request when unconfigured", async () => {
    vi.stubEnv("AMPLIFY_BACKEND_URL", "");
    vi.stubEnv("AMPLIFY_BACKEND_PUBLISHABLE_KEY", "");

    await expect(fetchPublicConfig(["site.name"])).resolves.toEqual({});
    expect(mock.createClient).not.toHaveBeenCalled();
  });

  it("reads only requested keys and preserves the storefront cache options", async () => {
    vi.stubEnv("AMPLIFY_BACKEND_URL", "https://backend.example/");
    vi.stubEnv("AMPLIFY_BACKEND_PUBLISHABLE_KEY", "public-test-key");
    mock.rpc.mockReturnValue({
      throwOnError: async () => ({
        data: { "site.name": "Store" },
        error: null,
        status: 200,
      }),
    });
    mock.createClient.mockReturnValue({ rpc: mock.rpc });
    const next = { revalidate: 60, tags: ["site-content"] };

    await expect(
      fetchPublicConfig(["site.name"], {
        next,
        headers: { "x-storefront-revision": "3" },
      }),
    ).resolves.toEqual({ "site.name": "Store" });

    expect(mock.createClient).toHaveBeenCalledWith(
      "https://backend.example/",
      "public-test-key",
      expect.objectContaining({
        db: { retry: false },
        global: expect.objectContaining({ fetch: expect.any(Function) }),
      }),
    );
    expect(mock.rpc).toHaveBeenCalledWith("read_storefront_config", {
      requested_keys: ["site.name"],
    });
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearAdminLoginAuditFlag,
  recordAdminLoginOnce,
} from "./recordAdminLogin";

const recordAdminLoginAdmin = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/gen3BrowserClient", () => ({
  getGen3BrowserClient: () => ({ rpc: recordAdminLoginAdmin }),
}));

type LoginAuditResult = { error: { message: string } | null };

function loginAuditResult(
  error: LoginAuditResult["error"] = null,
): LoginAuditResult {
  return { error };
}

describe("recordAdminLoginOnce", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
    vi.stubGlobal("window", {
      navigator: { userAgent: "test-agent" },
    });
    recordAdminLoginAdmin.mockReset();
  });

  afterEach(() => {
    clearAdminLoginAuditFlag();
    vi.unstubAllGlobals();
  });

  it("writes one login when load, focus, and visibility overlap", async () => {
    let release: (value: LoginAuditResult) => void = () => {};
    recordAdminLoginAdmin.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );

    const first = recordAdminLoginOnce("admin");
    const second = recordAdminLoginOnce("admin");
    const third = recordAdminLoginOnce("admin");
    release(loginAuditResult());
    await Promise.all([first, second, third]);

    expect(recordAdminLoginAdmin).toHaveBeenCalledTimes(1);

    await recordAdminLoginOnce("admin");
    expect(recordAdminLoginAdmin).toHaveBeenCalledTimes(1);
  });

  it("retries after a failed write", async () => {
    recordAdminLoginAdmin.mockResolvedValueOnce(
      loginAuditResult({ message: "unavailable" }),
    );
    await recordAdminLoginOnce("admin");

    recordAdminLoginAdmin.mockResolvedValueOnce(loginAuditResult());
    await recordAdminLoginOnce("admin");

    expect(recordAdminLoginAdmin).toHaveBeenCalledTimes(2);
    await recordAdminLoginOnce("admin");
    expect(recordAdminLoginAdmin).toHaveBeenCalledTimes(2);
  });
});

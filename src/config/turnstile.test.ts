import { describe, expect, it } from "vitest";
import { isSecretSystemConfigKey } from "@/lib/kit/adminAuditActions";
import { PUBLIC_SYSTEM_CONFIG_KEYS } from "@/lib/kit/publicSystemConfigKeys";
import {
  TURNSTILE_CONFIG_KEYS,
  mergeTurnstilePublicConfig,
  parseTurnstileEnabled,
  turnstileSecretConfigured,
} from "./turnstile";

describe("turnstile config", () => {
  it("keeps public keys and the shared key strings aligned", () => {
    expect(PUBLIC_SYSTEM_CONFIG_KEYS).toContain(TURNSTILE_CONFIG_KEYS.enabled);
    expect(PUBLIC_SYSTEM_CONFIG_KEYS).toContain(TURNSTILE_CONFIG_KEYS.siteKey);
    expect(PUBLIC_SYSTEM_CONFIG_KEYS).not.toContain(
      TURNSTILE_CONFIG_KEYS.secret,
    );
    expect(isSecretSystemConfigKey(TURNSTILE_CONFIG_KEYS.secret)).toBe(true);
  });

  it("treats only the string true as enabled", () => {
    expect(parseTurnstileEnabled("true")).toBe(true);
    expect(parseTurnstileEnabled(" TRUE ")).toBe(true);
    expect(parseTurnstileEnabled("false")).toBe(false);
    expect(parseTurnstileEnabled(undefined)).toBe(false);
  });

  it("merges the public site key and ignores a missing secret flag", () => {
    expect(
      mergeTurnstilePublicConfig({
        [TURNSTILE_CONFIG_KEYS.enabled]: "true",
        [TURNSTILE_CONFIG_KEYS.siteKey]: "  site-key  ",
      }),
    ).toEqual({ enabled: true, siteKey: "site-key" });
    expect(mergeTurnstilePublicConfig({})).toEqual({
      enabled: false,
      siteKey: "",
    });
    expect(turnstileSecretConfigured("  secret  ")).toBe(true);
    expect(turnstileSecretConfigured("   ")).toBe(false);
  });
});

import {
  enforceGuestTurnstile,
  verifyTurnstileToken,
} from "@/lib/kit/turnstileGate";
it("checks the action and rejects unavailable verification", async () => {
  const verify = async (action: string) =>
    verifyTurnstileToken("secret", "token", async () =>
      Response.json({ success: true, action }),
    );
  expect(await verify("guest_checkout")).toBe(true);
  expect(await verify("other")).toBe(false);
  await expect(
    enforceGuestTurnstile({
      enabledRaw: "true",
      secret: "secret",
      token: "token",
      verify: async () => {
        throw new Error("offline");
      },
    }),
  ).rejects.toThrow("Verification failed");
});

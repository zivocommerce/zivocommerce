import { describe, expect, it } from "vitest";
import {
  readSetupBootstrapSecret,
  setupBootstrapSecretMatches,
} from "./bootstrapSecret.server";

describe("setup bootstrap secret", () => {
  it("reads a trimmed secret and treats blanks as missing", () => {
    expect(
      readSetupBootstrapSecret({
        GEN3_SETUP_BOOTSTRAP_SECRET: "  install-secret  ",
      }),
    ).toBe("install-secret");
    expect(
      readSetupBootstrapSecret({ GEN3_SETUP_BOOTSTRAP_SECRET: "   " }),
    ).toBeUndefined();
    expect(readSetupBootstrapSecret({})).toBeUndefined();
  });

  it("accepts only an exact secret match", () => {
    expect(
      setupBootstrapSecretMatches("install-secret", "install-secret"),
    ).toBe(true);
    expect(setupBootstrapSecretMatches("install-secret", "other-secret")).toBe(
      false,
    );
    expect(setupBootstrapSecretMatches("short", "much-longer-secret")).toBe(
      false,
    );
  });
});

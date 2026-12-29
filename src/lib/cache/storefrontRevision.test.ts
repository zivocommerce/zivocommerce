import { describe, expect, it } from "vitest";
import { STOREFRONT_DATA_REVISION_KEY } from "@/config/storefrontDataRevision";
import {
  nextStorefrontDataRevision,
  revisionFromPublicConfig,
  StorefrontRevisionReadError,
} from "./storefrontRevision";

describe("nextStorefrontDataRevision", () => {
  it("uses the current time when nothing newer is stored", () => {
    expect(nextStorefrontDataRevision("0", 1_000)).toBe("1000");
    expect(nextStorefrontDataRevision("999", 1_000)).toBe("1000");
  });

  it("moves past a value already at or ahead of the current time", () => {
    expect(nextStorefrontDataRevision("1000", 1_000)).toBe("1001");
    expect(nextStorefrontDataRevision("1005", 1_000)).toBe("1006");
  });

  it("does not treat a non-numeric stored value as a generation", () => {
    expect(nextStorefrontDataRevision("nope", 1_000)).toBe("1000");
  });
});

describe("revisionFromPublicConfig", () => {
  it("treats a successful payload with no row as generation 0", () => {
    expect(revisionFromPublicConfig("{}")).toBe("0");
    expect(
      revisionFromPublicConfig(
        JSON.stringify({ [STOREFRONT_DATA_REVISION_KEY]: "  " }),
      ),
    ).toBe("0");
  });

  it("returns the stored generation", () => {
    expect(
      revisionFromPublicConfig(
        JSON.stringify({ [STOREFRONT_DATA_REVISION_KEY]: " 42 " }),
      ),
    ).toBe("42");
  });

  it("fails closed when the payload is missing or unreadable", () => {
    expect(() => revisionFromPublicConfig(null)).toThrow(
      StorefrontRevisionReadError,
    );
    expect(() => revisionFromPublicConfig("not-json")).toThrow(
      StorefrontRevisionReadError,
    );
    expect(() => revisionFromPublicConfig("[]")).toThrow(
      StorefrontRevisionReadError,
    );
  });
});

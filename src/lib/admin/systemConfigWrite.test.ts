import { describe, expect, it } from "vitest";
import { shouldWriteSystemConfig } from "./systemConfigWrite";

describe("shouldWriteSystemConfig", () => {
  it("skips a missing key that is still at the implicit default", () => {
    expect(shouldWriteSystemConfig(null, "false", "false")).toBe(false);
    expect(shouldWriteSystemConfig(null, "test", "test")).toBe(false);
    expect(shouldWriteSystemConfig(null, "", "")).toBe(false);
  });

  it("writes a missing key once the value leaves the default", () => {
    expect(shouldWriteSystemConfig(null, "true", "false")).toBe(true);
    expect(shouldWriteSystemConfig(null, "live", "test")).toBe(true);
  });

  it("skips a stored value that did not change", () => {
    expect(shouldWriteSystemConfig("false", "false", "false")).toBe(false);
    expect(shouldWriteSystemConfig("30", "30")).toBe(false);
    expect(shouldWriteSystemConfig("pk_test_x", "pk_test_x", "")).toBe(false);
  });

  it("writes when a stored value changes, including clearing it", () => {
    expect(shouldWriteSystemConfig("true", "false", "false")).toBe(true);
    expect(shouldWriteSystemConfig("pk_test_x", "", "")).toBe(true);
  });
});

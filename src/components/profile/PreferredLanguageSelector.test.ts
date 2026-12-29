import { describe, expect, it } from "vitest";
import { getPrimaryContentLanguage } from "@/i18n/localeRegistry";
import { resolveStoredLanguage } from "./resolveStoredLanguage";

describe("resolveStoredLanguage", () => {
  const primary = getPrimaryContentLanguage();
  const allowed = new Set([primary, "zh", "ja"]);

  it("keeps a stored code that is still enabled", () => {
    expect(resolveStoredLanguage("ja", allowed)).toBe("ja");
  });

  it("maps zh variants to zh when that locale is enabled", () => {
    expect(resolveStoredLanguage("zh", allowed)).toBe("zh");
    expect(resolveStoredLanguage("zh-CN", allowed)).toBe("zh");
  });

  it("falls back to the primary language when the stored code is unavailable", () => {
    expect(resolveStoredLanguage("xx", allowed)).toBe(primary);
    expect(resolveStoredLanguage(undefined, allowed)).toBe(primary);
  });

  it("falls back to the first enabled language when the primary is disabled", () => {
    const koOnly = new Set(["ko"]);
    expect(resolveStoredLanguage(primary, koOnly)).toBe("ko");
    expect(resolveStoredLanguage(undefined, koOnly)).toBe("ko");
  });
});

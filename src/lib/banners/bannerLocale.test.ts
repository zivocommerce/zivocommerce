import { describe, expect, it } from "vitest";
import { bannerMatchesLocale, normalizeBannerLocale } from "./bannerLocale";

describe("bannerMatchesLocale", () => {
  it("rejects missing locale", () => {
    expect(bannerMatchesLocale(undefined, "zh", "zh")).toBe(false);
    expect(normalizeBannerLocale(null)).toBe("");
  });

  it("matches a specific language code only", () => {
    expect(bannerMatchesLocale("zh", "zh", "zh")).toBe(true);
    expect(bannerMatchesLocale("zh", "en", "en")).toBe(false);
    expect(bannerMatchesLocale("ja", "jp", "ja")).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { suggestStorefrontLocale } from "./locale-detection";

const enabled = ["en", "cn", "jp", "kr"] as const;

describe("suggestStorefrontLocale", () => {
  it("suggests the first enabled locale that differs from the current site", () => {
    expect(suggestStorefrontLocale(["ja-JP", "en-US"], "en", enabled)).toBe(
      "jp",
    );
    expect(suggestStorefrontLocale(["de-DE"], "en", enabled)).toBeNull();
  });

  it("stops when the first enabled match is already the current site", () => {
    expect(suggestStorefrontLocale(["ja", "de"], "jp", enabled)).toBeNull();
    expect(suggestStorefrontLocale(["en-US", "ja"], "en", enabled)).toBeNull();
  });

  it("skips unknown tags instead of treating them as English", () => {
    expect(suggestStorefrontLocale(["pt-BR", "xx"], "jp", enabled)).toBeNull();
    expect(suggestStorefrontLocale(["xx", "ja"], "en", enabled)).toBe("jp");
  });

  it("skips a disabled locale and uses the next tag", () => {
    expect(suggestStorefrontLocale(["fr-FR", "ja"], "en", ["en", "jp"])).toBe(
      "jp",
    );
    expect(
      suggestStorefrontLocale(["fr", "en"], "en", ["en", "jp"]),
    ).toBeNull();
  });

  it("does not suggest Simplified Chinese when that locale is disabled", () => {
    expect(suggestStorefrontLocale(["zh-CN"], "en", ["en"])).toBeNull();
    expect(
      suggestStorefrontLocale(["zh-Hans-US", "zh-CN"], "en", ["en"]),
    ).toBeNull();
    expect(
      suggestStorefrontLocale(["zh-TW", "en-US"], "en", ["en"]),
    ).toBeNull();
    expect(suggestStorefrontLocale(["zh-CN", "ja"], "en", ["en", "jp"])).toBe(
      "jp",
    );
  });

  it("maps Chinese tags to Simplified Chinese", () => {
    expect(suggestStorefrontLocale(["zh-TW"], "en", enabled)).toBe("cn");
    expect(suggestStorefrontLocale(["zh-HK"], "en", enabled)).toBe("cn");
    expect(suggestStorefrontLocale(["zh-Hant"], "en", enabled)).toBe("cn");
    expect(suggestStorefrontLocale(["zh-MO"], "en", enabled)).toBe("cn");
    expect(suggestStorefrontLocale(["zh-CN"], "en", enabled)).toBe("cn");
    expect(suggestStorefrontLocale(["zh-Hans"], "en", enabled)).toBe("cn");
    expect(suggestStorefrontLocale(["zh"], "en", enabled)).toBe("cn");
    expect(suggestStorefrontLocale(["zh-TW"], "cn", enabled)).toBeNull();
  });

  it("returns null when nothing matches", () => {
    expect(suggestStorefrontLocale([], "en", enabled)).toBeNull();
  });
});

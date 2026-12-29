import { describe, expect, it } from "vitest";
import {
  buildOfficialBannerImageFileName,
  compactLocalizedMap,
  existingBannerDedupKey,
  getBannerImportDedupKey,
  officialBannerImportPosition,
  officialBannerPositionError,
  parseOfficialBannerImageBase,
} from "./bannerImport";

describe("banner official import helpers", () => {
  it("scopes dedupe and filename by locale", () => {
    expect(
      getBannerImportDedupKey({
        slug: "hero-1",
        locale: "zh-TW",
      }),
    ).toBe("hero-1:zh-TW");
    expect(buildOfficialBannerImageFileName("hero-1", "a.jpg", "zh-TW")).toBe(
      "hero-1--zh-TW.jpg",
    );
    expect(parseOfficialBannerImageBase("hero-1--zh-TW")).toEqual({
      slug: "hero-1",
      locale: "zh-TW",
      dedupKey: "hero-1:zh-TW",
    });
    expect(parseOfficialBannerImageBase("hero-1--zh-TW-a1b2c3d4")).toEqual({
      slug: "hero-1",
      locale: "zh-TW",
      dedupKey: "hero-1:zh-TW",
    });
  });

  it("reads existing row keys from path or locale field", () => {
    expect(
      existingBannerDedupKey({
        imageKey: "zivo-gallery/pennants/hero-1--ja.jpg",
      }),
    ).toBe("hero-1:ja");
    expect(
      existingBannerDedupKey({
        imageKey: "zivo-gallery/pennants/hero-1--ja-a1b2c3d4.jpg",
      }),
    ).toBe("hero-1:ja");
    expect(
      existingBannerDedupKey({
        imageKey: "zivo-gallery/pennants/hero-1.jpg",
        locale: "en",
      }),
    ).toBe("");
    expect(
      existingBannerDedupKey({
        slug: "sample-page-hero",
        locale: "en",
      }),
    ).toBe("sample-page-hero:en");
    expect(existingBannerDedupKey(null)).toBe("");
  });

  it("compacts empty overlay maps for text-on-image rows", () => {
    expect(compactLocalizedMap({ en: "", "zh-TW": "  " })).toBeUndefined();
    expect(compactLocalizedMap({ en: "Hello" })).toEqual({ en: "Hello" });
  });

  it("checks positions by pack and writes the stored value", () => {
    expect(officialBannerPositionError("carousel", "DRAWER")).toBe(
      "wrongCarouselPosition",
    );
    expect(officialBannerPositionError("carousel", "HOME")).toBeNull();
    expect(officialBannerPositionError("layout", "BLOCK")).toBeNull();
    expect(officialBannerPositionError("layout", "CTA")).toBeNull();
    expect(officialBannerPositionError("layout", "HOME")).toBe(
      "wrongLayoutPosition",
    );
    expect(officialBannerPositionError("layout", "DRAWER")).toBe(
      "wrongLayoutPosition",
    );
    expect(officialBannerImportPosition("layout", "PAGE_HERO")).toBe(
      "PAGE_HERO",
    );
    expect(officialBannerImportPosition("carousel", undefined)).toBe("HOME");
  });
});

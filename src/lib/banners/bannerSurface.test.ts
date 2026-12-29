import { describe, expect, it } from "vitest";
import {
  bannerHasSurface,
  bannerSupportsSolidColor,
  bannerTextTone,
  normalizeBannerColor,
} from "./bannerSurface";

describe("banner surface helpers", () => {
  it("allows solid color on the page hero and footer band", () => {
    expect(bannerSupportsSolidColor("PAGE_HERO")).toBe(true);
    expect(bannerSupportsSolidColor("CTA")).toBe(true);
    expect(bannerSupportsSolidColor("BLOCK")).toBe(false);
    expect(bannerSupportsSolidColor("DRAWER")).toBe(false);
  });

  it("normalizes short and long hex colors", () => {
    expect(normalizeBannerColor("#F1EEE8")).toBe("#f1eee8");
    expect(normalizeBannerColor("#2f3")).toBe("#22ff33");
    expect(normalizeBannerColor("cream")).toBeNull();
    expect(normalizeBannerColor("")).toBeNull();
  });

  it("picks text tone from photo or fill luminance", () => {
    expect(bannerTextTone("#f1eee8", false)).toBe("dark");
    expect(bannerTextTone("#2f3c45", false)).toBe("light");
    expect(bannerTextTone("#f1eee8", true)).toBe("light");
  });

  it("accepts a photo, a color, or both", () => {
    expect(bannerHasSurface({ imageKey: "zivo-gallery/pennants/a.jpg" })).toBe(
      true,
    );
    expect(bannerHasSurface({ backgroundColor: "#2f3c45" })).toBe(true);
    expect(bannerHasSurface({ imageKey: "", backgroundColor: "" })).toBe(false);
  });
});

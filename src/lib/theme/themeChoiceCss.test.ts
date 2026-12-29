import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME_CHOICE,
  formatThemeChoice,
  normalizeThemeChoice,
  parseThemeChoice,
  themeChoiceToCss,
} from "./themePresets";

describe("themeChoiceToCss", () => {
  it("emits nothing for the stylesheet default", () => {
    expect(themeChoiceToCss(null)).toBe("");
    expect(themeChoiceToCss(DEFAULT_THEME_CHOICE)).toBe("");
  });

  it("publishes only known variables for a changed color", () => {
    const choice = {
      ...DEFAULT_THEME_CHOICE,
      colors: { ...DEFAULT_THEME_CHOICE.colors, button: "#112233" },
    };
    const css = themeChoiceToCss(choice);
    expect(css.startsWith(':root,.zivo-shell[data-theme="zivo"]{')).toBe(true);
    expect(css).toContain("--zivo-look-ctl-mainish-fillbg:#112233");
    expect(css).not.toContain("<");
    expect(css.split("}")).toEqual([expect.any(String), ""]);
  });

  it("round-trips the config text into the same published css", () => {
    const choice = normalizeThemeChoice({
      ...DEFAULT_THEME_CHOICE,
      presetId: "wine",
      colors: { ...DEFAULT_THEME_CHOICE.colors, page: "#fffaf7" },
      radius: 12,
    });
    expect(choice).not.toBeNull();
    const parsed = parseThemeChoice(formatThemeChoice(choice!));
    expect(themeChoiceToCss(parsed)).toBe(themeChoiceToCss(choice));
  });

  it("rejects an unknown preset", () => {
    expect(normalizeThemeChoice({ presetId: "nope" })).toBeNull();
  });
});

describe("carousel layout", () => {
  it("defaults missing and unknown values to immersive", () => {
    for (const carouselLayout of [undefined, "other"]) {
      expect(
        normalizeThemeChoice({ presetId: "zivo", carouselLayout })
          ?.carouselLayout,
      ).toBe("immersive");
    }
  });
  it("preserves split layout in the admin save format", () => {
    const draft = formatThemeChoice({
      ...DEFAULT_THEME_CHOICE,
      carouselLayout: "split",
    });
    expect(draft).toContain("Carousel layout: B");
    expect(parseThemeChoice(draft)?.carouselLayout).toBe("split");
  });
});

import { describe, expect, it } from "vitest";
import {
  isLayoutBannerPosition,
  isPlacementBannerPosition,
  takeHomeBlockSlots,
} from "./positions";

describe("takeHomeBlockSlots", () => {
  it("pads missing rows so the storefront can show placeholders", () => {
    expect(takeHomeBlockSlots(["a"])).toEqual(["a", null, null]);
    expect(takeHomeBlockSlots(["a", "b", "c", "d"])).toEqual(["a", "b", "c"]);
    expect(takeHomeBlockSlots([])).toEqual([null, null, null]);
  });
});

describe("layout banner positions", () => {
  it("accepts feature banners and page chrome, not the homepage zivo-reel", () => {
    expect(isLayoutBannerPosition("BLOCK")).toBe(true);
    expect(isLayoutBannerPosition("PAGE_HERO")).toBe(true);
    expect(isLayoutBannerPosition("CTA")).toBe(true);
    expect(isLayoutBannerPosition("DRAWER")).toBe(false);
    expect(isLayoutBannerPosition("HOME")).toBe(false);
    expect(isPlacementBannerPosition("BLOCK")).toBe(false);
    expect(isPlacementBannerPosition("CTA")).toBe(true);
  });
});

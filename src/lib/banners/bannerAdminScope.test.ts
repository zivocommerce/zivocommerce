import { describe, expect, it } from "vitest";
import {
  bannerAdminAddPath,
  bannerAdminEditPath,
  bannerAdminListPath,
  bannerScopeForPosition,
  defaultPositionForScope,
  isPositionInScope,
} from "./bannerAdminScope";

describe("bannerAdminScope", () => {
  it("keeps homepage slides on the zivo-reel pages", () => {
    expect(bannerScopeForPosition("HOME")).toBe("carousel");
    expect(bannerAdminListPath("carousel")).toBe("/banners");
    expect(bannerAdminAddPath("carousel")).toBe("/banners/add");
    expect(bannerAdminEditPath("carousel", "abc")).toBe("/banners/edit/abc");
    expect(isPositionInScope("carousel", "HOME")).toBe(true);
    expect(isPositionInScope("carousel", "BLOCK")).toBe(false);
  });

  it("keeps feature banners and page chrome on the layout pages", () => {
    expect(bannerScopeForPosition("BLOCK")).toBe("layout");
    expect(bannerScopeForPosition("DRAWER")).toBeNull();
    expect(bannerAdminListPath("layout")).toBe("/layout");
    expect(bannerAdminAddPath("layout", "CTA")).toBe(
      "/layout/add?position=CTA",
    );
    expect(defaultPositionForScope("layout", "PAGE_HERO")).toBe("PAGE_HERO");
    expect(defaultPositionForScope("layout", "HOME")).toBe("BLOCK");
    expect(isPositionInScope("layout", "HOME")).toBe(false);
  });
});

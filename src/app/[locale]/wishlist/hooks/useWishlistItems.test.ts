import { describe, expect, it } from "vitest";
import { wishlistPageFlags } from "./wishlistPageFlags";

describe("wishlistPageFlags", () => {
  it("hides empty and show-more together after the last visible row is removed", () => {
    expect(wishlistPageFlags(false, 0, true)).toEqual({
      showEmpty: false,
      showCount: false,
      showMore: false,
    });
  });

  it("shows empty only when nothing remains to page in", () => {
    expect(wishlistPageFlags(false, 0, false).showEmpty).toBe(true);
    expect(wishlistPageFlags(false, 0, false).showMore).toBe(false);
  });

  it("shows load more only while rows are still on screen", () => {
    expect(wishlistPageFlags(false, 10, true).showMore).toBe(true);
    expect(wishlistPageFlags(false, 10, true).showEmpty).toBe(false);
  });
});

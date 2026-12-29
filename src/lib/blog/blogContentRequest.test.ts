import { describe, expect, it } from "vitest";
import { isSafeBlogContentPath } from "./blogContentRequest";

describe("isSafeBlogContentPath", () => {
  it("accepts Blog Content API path segments", () => {
    expect(isSafeBlogContentPath(["categories"])).toBe(true);
    expect(isSafeBlogContentPath(["posts", "en"])).toBe(true);
    expect(
      isSafeBlogContentPath(["posts", "sample-post", "zh-TW", "publish"]),
    ).toBe(true);
    expect(isSafeBlogContentPath(["media", "upload"])).toBe(true);
  });

  it("rejects empty, traversal, and unsafe segments", () => {
    expect(isSafeBlogContentPath([])).toBe(false);
    expect(isSafeBlogContentPath([".."])).toBe(false);
    expect(isSafeBlogContentPath(["posts", "..", "en"])).toBe(false);
    expect(isSafeBlogContentPath(["https:"])).toBe(false);
    expect(isSafeBlogContentPath(["posts", "a/b"])).toBe(false);
  });
});

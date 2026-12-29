import { describe, expect, it } from "vitest";
import { resolveSiteAssetUrl } from "./resolveSiteAssetUrl";

describe("resolveSiteAssetUrl", () => {
  it("does not append a cache-bust query to same-origin public files", () => {
    expect(
      resolveSiteAssetUrl(
        "/frontend/zivo/other/zivo-brand-logo.png",
        "ZivoCommerce",
        "1",
      ),
    ).toBe("/frontend/zivo/other/zivo-brand-logo.png");
  });

  it("still cache-busts absolute CDN urls", () => {
    expect(
      resolveSiteAssetUrl(
        "https://cdn.example.com/logo.png",
        "ZivoCommerce",
        "9",
      ),
    ).toBe("https://cdn.example.com/logo.png?v=9");
  });
});

it("keeps immutable uploaded URLs stable across cache version changes", () => {
  const url =
    "https://cdn.example.com/shop/zivo-gallery/storefrontsite/12345678-1234-1234-1234-123456789abc.webp";
  expect(resolveSiteAssetUrl(url, "Logo", "123")).toBe(url);
});
it.each(["?v=custom", "?X-Amz-Signature=abc", "?Signature=abc&Expires=123"])(
  "preserves an external image with %s",
  (suffix) => {
    const url = "https://example.test/logo.png" + suffix;
    expect(resolveSiteAssetUrl(url, "Logo", "123")).toBe(url);
  },
);
it("puts a cache version before the fragment without rewriting existing query data", () => {
  expect(
    resolveSiteAssetUrl(
      "https://example.test/logo.svg?x=a%20b#dark",
      "Logo",
      "a/b",
    ),
  ).toBe("https://example.test/logo.svg?x=a%20b&v=a%2Fb#dark");
});
it("leaves inline images untouched", () => {
  const url = "data:image/png;base64,AAAA";
  expect(resolveSiteAssetUrl(url, "Logo", "2")).toBe(url);
});

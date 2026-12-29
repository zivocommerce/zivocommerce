import { describe, expect, it } from "vitest";
import {
  extractHrefs,
  normalizeCrawlUrl,
  parseSitemapLocs,
  remapLocToBase,
} from "../../../scripts/dev/lib/smokeHttp.mjs";

describe("smoke HTTP helpers", () => {
  it("extracts hrefs and keeps same-origin locale paths", () => {
    const html = `
      <a href="/products">Products</a>
      <a href="https://example.com/out">out</a>
      <a href="mailto:a@b.c">mail</a>
    `;
    expect(extractHrefs(html)).toEqual([
      "/products",
      "https://example.com/out",
      "mailto:a@b.c",
    ]);
    expect(
      normalizeCrawlUrl(
        "/products",
        "http://localhost:3000/",
        "http://localhost:3000",
      ),
    ).toBe("http://localhost:3000/products");
    expect(
      normalizeCrawlUrl(
        "https://example.com/out",
        "http://localhost:3000/",
        "http://localhost:3000",
      ),
    ).toBeNull();
  });

  it("remaps public sitemap locs onto the local origin", () => {
    const xml = `
      <urlset>
        <url><loc>https://example.com/product/sample-product</loc></url>
      </urlset>
    `;
    expect(parseSitemapLocs(xml)).toEqual([
      "https://example.com/product/sample-product",
    ]);
    expect(
      remapLocToBase(
        "https://example.com/product/sample-product",
        "http://localhost:3000",
      ),
    ).toBe("http://localhost:3000/product/sample-product");
  });
});

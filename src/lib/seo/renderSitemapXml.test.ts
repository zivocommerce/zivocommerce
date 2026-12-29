import { describe, expect, it } from "vitest";
import { renderSitemapXml } from "@/lib/seo/renderSitemapXml";
import { SITEMAP_CSS } from "@/lib/seo/sitemapCss";

describe("renderSitemapXml", () => {
  it("links a CSS stylesheet, not XSLT", () => {
    const xml = renderSitemapXml([{ url: "https://shop.example/en" }], {
      stylesheetHref: "/sitemap.css",
    });
    expect(xml).toContain(
      '<?xml-stylesheet type="text/css" href="/sitemap.css"?>',
    );
    expect(xml).not.toContain("text/xsl");
    expect(xml).toContain("<loc>https://shop.example/en</loc>");
  });

  it("omits the stylesheet when none is given", () => {
    expect(renderSitemapXml([])).not.toContain("xml-stylesheet");
  });
});

describe("sitemap CSS", () => {
  it("styles sitemap elements and hides hreflang links", () => {
    expect(SITEMAP_CSS).toContain("counter-increment");
    expect(SITEMAP_CSS).toContain("xhtml|link");
    expect(SITEMAP_CSS).not.toContain("xsl:");
  });
});

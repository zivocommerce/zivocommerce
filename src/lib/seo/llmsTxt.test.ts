import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site.config";
import { localizedPath } from "@/i18n/localizedPath";
import { buildLlmsTxt } from "./llmsTxt";

const STORE = {
  name: "Northwind Shop",
  url: "https://shop.example/",
  tagline: "Sample catalog",
} as const;

function expectStoreOnlyCopy(text: string) {
  expect(text.toLowerCase()).not.toContain("zivocommerce");
  expect(text.toLowerCase()).not.toContain("built with");
  expect(text.toLowerCase()).not.toContain("runs on");
}

describe("buildLlmsTxt", () => {
  it("starts with an H1 and uses language codes, not URL segments", () => {
    const text = buildLlmsTxt({
      name: STORE.name,
      url: STORE.url,
      tagline: STORE.tagline,
      defaultLocale: siteConfig.defaultLocale,
      locales: [
        { url: "en", lang: "en", name: "English" },
        { url: "cn", lang: "zh", name: "简体中文" },
        { url: "jp", lang: "ja", name: "日本語" },
      ],
    });

    expect(text.startsWith("# Northwind Shop\n")).toBe(true);
    expect(text).toContain(
      "Northwind Shop lists catalog, brand, category, and journal pages for anyone to read.",
    );
    expect(text).toContain("> Sample catalog");
    expectStoreOnlyCopy(text);
    const origin = "https://shop.example";
    expect(text).toContain(
      `[English](${origin}${localizedPath("en", "/")}): en`,
    );
    expect(text).toContain(
      `[简体中文](${origin}${localizedPath("cn", "/")}): zh`,
    );
    expect(text).toContain(
      `[日本語](${origin}${localizedPath("jp", "/")}): ja`,
    );
    const pageLocale =
      ["en", "cn", "jp"].find(
        (locale) => locale === siteConfig.defaultLocale,
      ) ?? "en";
    expect(text).toContain(
      `[Catalog](${origin}${localizedPath(pageLocale, "/products")})`,
    );
    expect(text).not.toContain('hreflang="cn"');
    expect(text).not.toContain(`${origin}/${siteConfig.defaultLocale}/`);
  });

  it("lists published journal posts at /post/{slug}", () => {
    const text = buildLlmsTxt({
      name: STORE.name,
      url: STORE.url,
      tagline: STORE.tagline,
      defaultLocale: siteConfig.defaultLocale,
      locales: [{ url: "en", lang: "en", name: "English" }],
      posts: [{ slug: "about-us", title: "About Us" }],
    });
    const origin = "https://shop.example";
    const pageLocale = siteConfig.defaultLocale;
    expect(text).toContain(
      `[About Us](${origin}${localizedPath(pageLocale, "/post/about-us")})`,
    );
    expectStoreOnlyCopy(text);
  });

  it("falls back to the site host when the store name is empty", () => {
    const text = buildLlmsTxt({
      name: "  ",
      url: STORE.url,
      tagline: "",
      defaultLocale: "en",
      locales: [{ url: "en", lang: "en", name: "English" }],
    });

    expect(text.startsWith("# shop.example\n")).toBe(true);
    expect(text).toContain("> Open catalog and notes from shop.example.");
    expectStoreOnlyCopy(text);
  });
});

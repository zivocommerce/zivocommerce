import { describe, expect, it } from "vitest";
import { localizedPath } from "@/i18n/localizedPath";
import {
  getBlogDimensionRaw,
  getBlogDimensionValue,
  getProductDimensionValue,
  getTagDimensionValue,
  parseBlogDimensionValue,
  parseLocalePrefixedDimension,
  resolveStorefrontAnalyticsLocale,
  withAnalyticsLocale,
} from "./analyticsPathLabels";
import {
  formatAnalyticsDimensionValue,
  getAnalyticsDimensionPublicPath,
  matchesAnalyticsLocaleFilter,
} from "./analyticsLabels";

const t = (key: string) => {
  const labels: Record<string, string> = {
    "analytics.dimensionValues.siteWide": "Site-wide",
    "analytics.dimensionValues.blogList": "Journal list",
    "analytics.dimensionValues.productList": "Product list",
    "analytics.dimensionValues.brandList": "Brand list",
    "analytics.dimensionValues.tagList": "Tag list",
    "analytics.dimensionValues.categoryList": "Category list",
  };
  return labels[key] ?? key;
};

describe("resolveStorefrontAnalyticsLocale", () => {
  it("prefers path locale over hint", () => {
    expect(resolveStorefrontAnalyticsLocale("/jp/product/a", "en")).toBe("jp");
  });

  it("falls back to hint when path has no locale", () => {
    expect(resolveStorefrontAnalyticsLocale("/product/a", "cn")).toBe("cn");
  });

  it("rejects unknown locales", () => {
    expect(resolveStorefrontAnalyticsLocale("/zh/product/a", "zh")).toBe(
      undefined,
    );
  });
});

describe("locale-prefixed dimension values", () => {
  it("builds and parses locale:rest", () => {
    expect(withAnalyticsLocale("jp", "sku-1")).toBe("jp:sku-1");
    expect(parseLocalePrefixedDimension("jp:sku-1")).toEqual({
      locale: "jp",
      rest: "sku-1",
    });
    expect(parseLocalePrefixedDimension("jp")).toBeNull();
  });

  it("prefixes product/list paths via aggregation helpers", () => {
    expect(getProductDimensionValue("/en/products")).toBe("__list__");
    expect(
      withAnalyticsLocale("en", getProductDimensionValue("/en/products")!),
    ).toBe("en:__list__");
  });

  it("treats /tags as the tag list and /tags/{slug} as a tag", () => {
    expect(getTagDimensionValue("/en/tags")).toBe("__list__");
    expect(getTagDimensionValue("/en/tags/best-seller")).toBe("best-seller");
  });
});

describe("blog dimension format", () => {
  it("returns raw kinds without locale", () => {
    expect(getBlogDimensionRaw("/jp/post/hello")).toBe("post:hello");
    expect(getBlogDimensionRaw("/cn/blog/news")).toBe("category:news");
    expect(getBlogDimensionRaw("/en/blog")).toBe("__list__");
  });

  it("returns locale-first values", () => {
    expect(getBlogDimensionValue("/jp/post/hello")).toBe("jp:post:hello");
    expect(getBlogDimensionValue("/blog", "cn")).toBe("cn:__list__");
  });

  it("parses locale-first blog values", () => {
    expect(parseBlogDimensionValue("jp:post:hello")).toEqual({
      kind: "post",
      locale: "jp",
      slug: "hello",
    });
    expect(parseBlogDimensionValue("en:__list__")).toEqual({
      kind: "list",
      locale: "en",
    });
    expect(parseBlogDimensionValue("post:hello")).toBeNull();
  });
});

describe("analytics labels", () => {
  it("formats values with locale prefix", () => {
    expect(formatAnalyticsDimensionValue("OVERALL", "ALL", t)).toBe(
      "Site-wide",
    );
    expect(formatAnalyticsDimensionValue("OVERALL", "jp", t)).toBe("jp");
    expect(formatAnalyticsDimensionValue("PRODUCT", "en:__list__", t)).toBe(
      "en · Product list",
    );
    expect(formatAnalyticsDimensionValue("TAG", "en:__list__", t)).toBe(
      "en · Tag list",
    );
    expect(formatAnalyticsDimensionValue("BLOG", "jp:post:hello", t)).toBe(
      "jp · hello",
    );
    expect(formatAnalyticsDimensionValue("SEARCH", "cn:sample", t)).toBe(
      "cn · sample",
    );
  });

  it("builds public paths from dimension locale", () => {
    expect(getAnalyticsDimensionPublicPath("en", "PRODUCT", "jp:sku-1")).toBe(
      localizedPath("jp", "/product/sku-1"),
    );
    expect(getAnalyticsDimensionPublicPath("en", "TAG", "en:__list__")).toBe(
      localizedPath("en", "/tags"),
    );
    expect(getAnalyticsDimensionPublicPath("en", "BLOG", "cn:__list__")).toBe(
      localizedPath("cn", "/blog"),
    );
    expect(
      getAnalyticsDimensionPublicPath("en", "BLOG", "jp:post:about-us"),
    ).toBe(localizedPath("jp", "/post/about-us"));
    expect(getAnalyticsDimensionPublicPath("en", "OVERALL", "jp")).toBe(
      localizedPath("jp", "/"),
    );
  });

  it("ignores admin UI language fallback for catalog dimension paths", () => {
    expect(
      getAnalyticsDimensionPublicPath("zh", "PRODUCT", "en:sample-product"),
    ).toBe(localizedPath("en", "/product/sample-product"));
    expect(
      getAnalyticsDimensionPublicPath("zh", "BRAND", "cn:sample-brand"),
    ).toBe(localizedPath("cn", "/brands/sample-brand"));
    expect(
      getAnalyticsDimensionPublicPath("zh", "SEARCH", "en:sample product"),
    ).toBe(
      localizedPath("en", `/search/${encodeURIComponent("sample product")}`),
    );
  });

  it("filters rows by storefront locale", () => {
    expect(matchesAnalyticsLocaleFilter("OVERALL", "ALL", "ALL")).toBe(true);
    expect(matchesAnalyticsLocaleFilter("OVERALL", "ALL", "jp")).toBe(false);
    expect(matchesAnalyticsLocaleFilter("OVERALL", "jp", "jp")).toBe(true);
    expect(matchesAnalyticsLocaleFilter("PRODUCT", "jp:sku", "jp")).toBe(true);
    expect(matchesAnalyticsLocaleFilter("PRODUCT", "en:sku", "jp")).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site.config";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";
import { adminHref, isAdminPath } from "./adminPaths";

const otherLocale = siteConfig.locales.find(
  (locale) => locale !== DEFAULT_URL_LOCALE,
)!;

describe("adminHref", () => {
  it("always omits the storefront locale prefix", () => {
    expect(adminHref(DEFAULT_URL_LOCALE, "/admin/products")).toBe(
      "/admin/products",
    );
    expect(adminHref(otherLocale, "/products")).toBe("/admin/products");
    expect(adminHref(DEFAULT_URL_LOCALE, "/admin")).toBe("/admin");
    expect(adminHref(DEFAULT_URL_LOCALE, "/admin/banners?position=CTA")).toBe(
      "/admin/banners?position=CTA",
    );
    expect(adminHref(otherLocale, "/admin/banners?position=CTA")).toBe(
      "/admin/banners?position=CTA",
    );
    expect(adminHref(otherLocale, "orders")).toBe("/admin/orders");
  });

  it("does not treat admin UI langs as URL prefixes", () => {
    expect(adminHref(DEFAULT_URL_LOCALE, "/admin")).not.toMatch(
      /^\/zh(\/|-TW)/,
    );
    expect(adminHref(otherLocale, "/admin/analytics/sessions")).toBe(
      "/admin/analytics/sessions",
    );
  });
});

describe("isAdminPath", () => {
  it("matches the public admin URL and the internal locale rewrite", () => {
    expect(isAdminPath("/admin")).toBe(true);
    expect(isAdminPath("/admin/orders")).toBe(true);
    expect(isAdminPath(`/${otherLocale}/admin`)).toBe(true);
    expect(isAdminPath(`/${otherLocale}/admin/orders`)).toBe(true);
    expect(isAdminPath("/administrator")).toBe(false);
    expect(isAdminPath(`/${otherLocale}/administrator`)).toBe(false);
    expect(isAdminPath("/products")).toBe(false);
  });
});

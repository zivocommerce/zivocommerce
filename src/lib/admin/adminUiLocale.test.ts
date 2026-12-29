import { describe, expect, it } from "vitest";
import {
  adminUiLangToStorefrontLocale,
  resolveAdminUiLang,
} from "./adminUiLocale";

describe("resolveAdminUiLang", () => {
  it("lets the cookie override the browser language", () => {
    expect(resolveAdminUiLang("zh-TW", "zh-CN,zh;q=0.9,en;q=0.8")).toBe("zh");
    expect(resolveAdminUiLang("en", "zh-HK,zh;q=0.9")).toBe("en");
    expect(resolveAdminUiLang("zh", "en-US,en;q=0.9")).toBe("zh");
  });

  it("uses the browser's preferred language when no cookie is set", () => {
    expect(resolveAdminUiLang(null, "zh-CN,zh;q=0.9,en;q=0.8")).toBe("zh");
    expect(resolveAdminUiLang(null, "zh-Hans,en;q=0.8")).toBe("zh");
    expect(resolveAdminUiLang(null, "zh-TW,zh;q=0.9,en;q=0.8")).toBe("zh");
    expect(resolveAdminUiLang(null, "zh-HK,zh-Hant;q=0.9,en;q=0.8")).toBe("zh");
    expect(resolveAdminUiLang(null, "zh-MO")).toBe("zh");
    expect(resolveAdminUiLang(null, "en-US,en;q=0.9,zh-CN;q=0.8")).toBe("en");
    expect(resolveAdminUiLang(null, "ja,en;q=0.8")).toBe("en");
    expect(resolveAdminUiLang(null, null)).toBe("en");
    expect(resolveAdminUiLang("nope", "zh-TW")).toBe("zh");
  });
});

describe("adminUiLangToStorefrontLocale", () => {
  it("maps the admin UI language onto an installed storefront", () => {
    expect(adminUiLangToStorefrontLocale("en")).toBe("en");
    expect(adminUiLangToStorefrontLocale("zh")).toBe("cn");
  });
});

import { describe, expect, it } from "vitest";
import {
  buildEnabledImportLanguageSet,
  isEnabledImportLanguage,
  omitDisabledLanguageKeys,
  stringifyEnabledLocalized,
} from "./enabledImportLanguages";

describe("enabled import languages", () => {
  const enabled = buildEnabledImportLanguageSet(["en", "hk", "cn", "jp", "kr"]);

  it("accepts URL locales and content languages for enabled storefronts", () => {
    expect(isEnabledImportLanguage("en", enabled)).toBe(true);
    expect(isEnabledImportLanguage("hk", enabled)).toBe(false);
    expect(isEnabledImportLanguage("zh-TW", enabled)).toBe(false);
    expect(isEnabledImportLanguage("zh-tw", enabled)).toBe(false);
    expect(isEnabledImportLanguage("jp", enabled)).toBe(true);
    expect(isEnabledImportLanguage("ja", enabled)).toBe(true);
    expect(isEnabledImportLanguage("kr", enabled)).toBe(true);
    expect(isEnabledImportLanguage("ko", enabled)).toBe(true);
    expect(isEnabledImportLanguage("cn", enabled)).toBe(true);
    expect(isEnabledImportLanguage("zh", enabled)).toBe(true);
  });

  it("skips languages outside the storefront list", () => {
    expect(isEnabledImportLanguage("de", enabled)).toBe(false);
    expect(isEnabledImportLanguage("fr", enabled)).toBe(false);
    expect(isEnabledImportLanguage("es", enabled)).toBe(false);
    expect(isEnabledImportLanguage("vn", enabled)).toBe(false);
    expect(isEnabledImportLanguage("vi", enabled)).toBe(false);
  });

  it("rejects empty codes", () => {
    expect(isEnabledImportLanguage("", enabled)).toBe(false);
    expect(isEnabledImportLanguage("  ", enabled)).toBe(false);
    expect(isEnabledImportLanguage(null, enabled)).toBe(false);
  });

  it("drops disabled language keys and keeps prices, sizes, and spec labels", () => {
    const name = omitDisabledLanguageKeys(
      {
        en: "Sample Product",
        de: "Beispielprodukt",
        ja: "サンプル商品",
        USD: "10",
      },
      enabled,
    );
    expect(name).toEqual({
      en: "Sample Product",
      ja: "サンプル商品",
      USD: "10",
    });

    expect(
      omitDisabledLanguageKeys({ length: 10, width: 20, height: 30 }, enabled),
    ).toEqual({ length: 10, width: 20, height: 30 });

    expect(
      omitDisabledLanguageKeys(
        {
          en: { Size: "L" },
          de: { Größe: "L" },
          ja: { サイズ: "L" },
        },
        enabled,
      ),
    ).toEqual({
      en: { Size: "L" },
      ja: { サイズ: "L" },
    });
  });

  it("omits a language map that has no enabled language left", () => {
    expect(
      omitDisabledLanguageKeys(
        { de: "Beispielprodukt", fr: "Produit exemple" },
        enabled,
      ),
    ).toBe(undefined);
    expect(
      stringifyEnabledLocalized({ de: "Beispielprodukt" }, enabled),
    ).toBeUndefined();
    expect(
      stringifyEnabledLocalized(
        { en: "Sample Product", de: "Beispielprodukt" },
        enabled,
      ),
    ).toBe(JSON.stringify({ en: "Sample Product" }));
  });
});

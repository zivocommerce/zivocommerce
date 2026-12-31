import { describe, expect, it } from "vitest";
import { buildEnabledImportLanguageSet } from "./enabledImportLanguages";
import {
  fillMissingLocalizedFields,
  mergeMissingLocalizedLanguages,
  overlayLocalizedLanguages,
} from "./mergeMissingImportLanguages";

describe("merge missing import languages", () => {
  const englishOnly = buildEnabledImportLanguageSet(["en"]);
  const englishAndChinese = buildEnabledImportLanguageSet(["en", "cn"]);

  it("fills a newly enabled language and keeps the stored copy", () => {
    const merged = mergeMissingLocalizedLanguages(
      { en: "Edited English" },
      { en: "Pack English", zh: "包装中文", ja: "パック日本語" },
      englishAndChinese,
    );
    expect(merged.changed).toBe(true);
    expect(merged.value).toEqual({
      en: "Edited English",
      zh: "包装中文",
    });
  });

  it("does not overwrite a language that is already stored", () => {
    const merged = mergeMissingLocalizedLanguages(
      { en: "Edited English", zh: "后台中文" },
      { en: "Pack English", zh: "包装中文" },
      englishAndChinese,
    );
    expect(merged.changed).toBe(false);
    expect(merged.value).toEqual({
      en: "Edited English",
      zh: "后台中文",
    });
  });

  it("ignores languages that are still turned off", () => {
    const merged = mergeMissingLocalizedLanguages(
      { en: "Sample Product" },
      { en: "Sample Product", zh: "示例商品" },
      englishOnly,
    );
    expect(merged.changed).toBe(false);
    expect(merged.value).toEqual({ en: "Sample Product" });
  });

  it("treats empty stored values as missing", () => {
    const merged = mergeMissingLocalizedLanguages(
      { en: "Sample Product", zh: "  " },
      { zh: "示例商品" },
      englishAndChinese,
    );
    expect(merged.changed).toBe(true);
    expect(merged.value).toEqual({ en: "Sample Product", zh: "示例商品" });
  });

  it("fills specification maps without touching existing languages", () => {
    const merged = mergeMissingLocalizedLanguages(
      { en: { Size: "L" } },
      { en: { Size: "M" }, zh: { 尺码: "L" } },
      englishAndChinese,
    );
    expect(merged.value).toEqual({
      en: { Size: "L" },
      zh: { 尺码: "L" },
    });
  });

  it("reports whether any localized field changed", () => {
    const filled = fillMissingLocalizedFields(
      {
        name: { en: "Tag" },
        description: { en: "Stored" },
      },
      {
        name: { en: "Tag", zh: "标签" },
        description: { en: "Pack", zh: "说明" },
      },
      ["name", "description"],
      englishAndChinese,
    );
    expect(filled.changed).toBe(true);
    expect(filled.values.name).toEqual({ en: "Tag", zh: "标签" });
    expect(filled.values.description).toEqual({
      en: "Stored",
      zh: "说明",
    });
  });
});

describe("overlay import languages", () => {
  const englishAndChinese = buildEnabledImportLanguageSet(["en", "cn"]);

  it("overwrites enabled pack languages and keeps the rest", () => {
    const merged = overlayLocalizedLanguages(
      { en: "Edited English", zh: "后台中文", ja: "保存日本語" },
      { en: "Pack English", zh: "包装中文", ko: "팩 한국어" },
      englishAndChinese,
    );
    expect(merged.changed).toBe(true);
    expect(merged.value).toEqual({
      en: "Pack English",
      zh: "包装中文",
      ja: "保存日本語",
    });
  });
});

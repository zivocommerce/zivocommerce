import { describe, expect, it } from "vitest";
import type { LanguageOption } from "@/i18n/locales";
import { filledMapFromSpecJson, parseSpecLangValue } from "./useSectionLocale";

const languages: LanguageOption[] = [
  { code: "en", name: "English", flag: "", locale: "en" },
  { code: "zh-TW", name: "繁體中文", flag: "", locale: "cn" },
];

describe("parseSpecLangValue", () => {
  it("parses JSON strings", () => {
    expect(parseSpecLangValue('{"Material":"Sample"}')).toEqual({
      Material: "Sample",
    });
  });

  it("accepts parsed objects from the API", () => {
    expect(parseSpecLangValue({ Material: "Sample", Weight: "10 kg" })).toEqual(
      {
        Material: "Sample",
        Weight: "10 kg",
      },
    );
  });

  it("returns undefined for empty or invalid values", () => {
    expect(parseSpecLangValue(undefined)).toBeUndefined();
    expect(parseSpecLangValue("")).toBeUndefined();
    expect(parseSpecLangValue("not-json")).toBeUndefined();
    expect(parseSpecLangValue([])).toBeUndefined();
  });
});

describe("filledMapFromSpecJson", () => {
  it("marks locales filled when specs are stored as objects", () => {
    expect(
      filledMapFromSpecJson(languages, {
        en: { Material: "Sample" },
        "zh-TW": {},
      }),
    ).toEqual({ en: true, "zh-TW": false });
  });

  it("marks locales filled when specs are stored as JSON strings", () => {
    expect(
      filledMapFromSpecJson(languages, {
        en: JSON.stringify({ Material: "Sample" }),
      }),
    ).toEqual({ en: true, "zh-TW": false });
  });
});

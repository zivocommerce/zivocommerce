import { describe, expect, it, afterEach } from "vitest";
import { siteConfig } from "@/config/site.config";
import { LOCALE_DEFINITIONS, languageChain } from "@/i18n/localeRegistry";
import {
  publishEnabledContentLanguages,
  resetEnabledContentLanguages,
} from "@/lib/i18n/enabledContentLanguages";
import {
  formatVariantAttributes,
  getPrimaryContentLanguage,
  LANGUAGES,
  resolveLocalizedRecord,
  resolveLocalizedText,
  resolveVariantSnapshotLabel,
} from "./locales";

const LANGUAGE_CODES = LOCALE_DEFINITIONS.map((d) => d.lang);

const nestedAttributes = {
  en: { Color: "Black", Size: "L" },
  zh: { 颜色: "黑色", 尺寸: "L" },
  ja: { 色: "黒", サイズ: "L" },
  ko: { 색상: "블랙", 사이즈: "L" },
  de: { Farbe: "Schwarz", Größe: "L" },
  fr: { Couleur: "Noir", Taille: "L" },
  es: { Color: "Negro", Talla: "L" },
};

describe("LANGUAGES", () => {
  it("lists the primary storefront language first", () => {
    expect(LANGUAGES[0]?.locale).toBe(siteConfig.defaultLocale);
    expect(LANGUAGES[0]?.code).toBe(getPrimaryContentLanguage());
  });
});

describe("resolveLocalizedText", () => {
  const primary: string = getPrimaryContentLanguage();
  const requested: string = primary === "de" ? "fr" : "de";
  const chain = languageChain(requested);
  const next = chain[1]!;
  const outside = LANGUAGE_CODES.find((lang) => !chain.includes(lang))!;

  afterEach(() => {
    resetEnabledContentLanguages();
  });

  it("uses the next language in the chain when the requested one is missing", () => {
    expect(
      resolveLocalizedText(
        { [next]: "Fallback title", [outside]: "Other title" },
        requested,
      ),
    ).toBe("Fallback title");
  });

  it("keeps a present translation", () => {
    expect(
      resolveLocalizedText(
        { [primary]: "Primary title", [requested]: "Local title" },
        requested,
      ),
    ).toBe("Local title");
  });

  it("does not fall back to a language outside the chain when it is not enabled", () => {
    expect(resolveLocalizedText({ [outside]: "Other title" }, requested)).toBe(
      "",
    );
  });

  it("falls back to another enabled language, not a disabled one", () => {
    publishEnabledContentLanguages(["en", "cn"]);
    expect(resolveLocalizedText({ zh: "简体标题", de: "Deutsch" }, "en")).toBe(
      "简体标题",
    );
    expect(resolveLocalizedText({ de: "Deutsch", fr: "Français" }, "en")).toBe(
      "",
    );
  });

  it("reads specs from the next language in the chain", () => {
    const specs: Record<string, Record<string, string>> = {
      [outside]: { Size: "outside" },
      [next]: { Size: "fallback" },
    };
    expect(resolveLocalizedRecord(specs, requested)).toEqual({
      Size: "fallback",
    });
  });

  it("does not read specs from a disabled language", () => {
    expect(
      resolveLocalizedRecord(
        { ja: { サイズ: "L" }, fr: { Taille: "L" } },
        "en",
      ),
    ).toEqual({});
    publishEnabledContentLanguages(["en", "jp"]);
    expect(
      resolveLocalizedRecord(
        { ja: { サイズ: "L" }, fr: { Taille: "L" } },
        "en",
      ),
    ).toEqual({ サイズ: "L" });
  });

  it("reads specs stored as locale maps", () => {
    const specs = {
      zh: { 规格: "盒装", 长度: "5.5" },
      en: { Pack: "Box", Length: "5.5" },
    };
    expect(resolveLocalizedRecord(specs, "zh")).toEqual({
      规格: "盒装",
      长度: "5.5",
    });
    expect(resolveLocalizedRecord(JSON.stringify(specs), "en")).toEqual({
      Pack: "Box",
      Length: "5.5",
    });
  });

  it("does not read specs stored as per-locale JSON strings", () => {
    expect(
      resolveLocalizedRecord(
        {
          zh: JSON.stringify({ 规格: "盒装" }),
          en: JSON.stringify({ Pack: "Box" }),
        },
        "zh",
      ),
    ).toEqual({});
  });

  it("does not treat a plain locale label as a spec map", () => {
    expect(
      resolveLocalizedRecord({ en: "Black", de: "Schwarz" }, "en"),
    ).toEqual({});
  });

  it("does not treat untagged text as a localized map", () => {
    expect(resolveLocalizedText("Sample Product", primary)).toBe("");
  });
});

describe("formatVariantAttributes", () => {
  it("reads the requested locale from nested maps instead of stringifying objects", () => {
    expect(formatVariantAttributes(nestedAttributes, "zh", " / ")).toBe(
      "颜色: 黑色 / 尺寸: L",
    );
    expect(formatVariantAttributes(nestedAttributes, "en", " / ")).toBe(
      "Color: Black / Size: L",
    );
  });
});

describe("resolveVariantSnapshotLabel", () => {
  it("formats nested snapshot attributes in the primary language by default", () => {
    expect(
      resolveVariantSnapshotLabel({
        sku: "SAMPLE-1",
        attributes: nestedAttributes,
      }),
    ).toBe(
      formatVariantAttributes(
        nestedAttributes,
        getPrimaryContentLanguage(),
        " / ",
      ),
    );
  });

  it("parses a JSON string snapshot the same way", () => {
    expect(
      resolveVariantSnapshotLabel(
        JSON.stringify({ sku: "SAMPLE-1", attributes: nestedAttributes }),
        "en",
      ),
    ).toBe("Color: Black / Size: L");
  });

  it("falls back to SKU when attributes are empty", () => {
    expect(
      resolveVariantSnapshotLabel({ sku: "SAMPLE-1", attributes: {} }),
    ).toBe("SAMPLE-1");
  });
});

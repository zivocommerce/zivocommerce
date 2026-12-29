import { describe, expect, it } from "vitest";
import type { MenuNode } from "./headerMenu";
import {
  brandSlugFromMenuImageKey,
  collectMenuImageKeys,
  parseMenuPack,
  rewriteMenuImageKeys,
} from "./menuPack";

const home: MenuNode = {
  id: "home",
  label: "Home",
  imageKey: null,
  link: { type: "home" },
  children: [],
};

describe("parseMenuPack", () => {
  it("keeps one tree per installed language", () => {
    const parsed = parseMenuPack({
      itemsByLanguage: {
        en: [home],
        zh: [{ ...home, id: "zh-home", label: "首页" }],
        ja: [],
      },
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.languages.map((item) => item.language)).toEqual(["en", "zh"]);
    expect(parsed.skippedLanguages).toBe(0);
  });

  it("skips languages the caller did not include, even when their tree is broken", () => {
    const parsed = parseMenuPack(
      {
        itemsByLanguage: {
          en: [home],
          de: [{ id: "bad" }],
          fr: [],
        },
      },
      { includeLanguage: (language) => language === "en" },
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.languages.map((item) => item.language)).toEqual(["en"]);
    expect(parsed.skippedLanguages).toBe(1);
  });

  it("reports only skipped languages when none are included", () => {
    const parsed = parseMenuPack(
      { itemsByLanguage: { de: [home] } },
      { includeLanguage: () => false },
    );
    expect(parsed).toEqual({
      ok: true,
      languages: [],
      skippedLanguages: 1,
    });
  });

  it("rejects an unknown language and a broken tree", () => {
    expect(parseMenuPack({ itemsByLanguage: { "xx-YY": [home] } }).ok).toBe(
      false,
    );
    expect(
      parseMenuPack({
        itemsByLanguage: { en: [{ ...home, label: "" }] },
      }),
    ).toEqual({ ok: false, error: { code: "badTree", language: "en" } });
    expect(parseMenuPack({ itemsByLanguage: { en: [] } })).toEqual({
      ok: false,
      error: { code: "empty" },
    });
  });
});

describe("menu image keys", () => {
  it("reads a brand slug and rewrites only resolved pictures", () => {
    const tree: MenuNode[] = [
      {
        ...home,
        children: [
          {
            id: "sample-brand",
            label: "Sample Brand",
            imageKey: "brandsData/sample-brand/img/logo.jpg",
            link: { type: "brand" as const, slug: "sample-brand" },
            children: [],
          },
        ],
      },
    ];
    expect(
      brandSlugFromMenuImageKey("brandsData/sample-brand/img/logo.jpg"),
    ).toBe("sample-brand");
    expect(brandSlugFromMenuImageKey("img/logo.jpg")).toBeNull();
    expect(collectMenuImageKeys(tree)).toEqual([
      "brandsData/sample-brand/img/logo.jpg",
    ]);
    const rewritten = rewriteMenuImageKeys(
      tree,
      new Map([
        [
          "brandsData/sample-brand/img/logo.jpg",
          "zivo-gallery/makers/sample-brand.png",
        ],
      ]),
    );
    expect(rewritten[0]?.children[0]?.imageKey).toBe(
      "zivo-gallery/makers/sample-brand.png",
    );
  });
});

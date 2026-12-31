import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  dryRunOfficialTheme,
  isSamplePackRoot,
  resolveOfficialThemeRoot,
} from "./officialPackDryRun";

function writeJson(file: string, data: unknown) {
  writeFileSync(file, JSON.stringify(data, null, 2));
}

function makeThemeRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "official-pack-"));
  const tags = join(root, "tags");
  mkdirSync(tags);
  writeJson(join(tags, "official-pack.json"), {
    schemaVersion: 1,
    pack: "tags",
    theme: "zivo",
  });
  writeJson(join(tags, "data.json"), [
    { slug: "minimal", name: { en: "Minimal" } },
  ]);
  return root;
}

describe("dryRunOfficialTheme", () => {
  it("allows the official demo identity only in examples/zivo", () => {
    const base = makeThemeRoot();
    function check(folder: string, url: string) {
      const root = join(base, folder);
      const dir = join(root, "site-settings");
      mkdirSync(dir, { recursive: true });
      writeJson(join(dir, "official-pack.json"), {
        schemaVersion: 1,
        pack: "site-settings",
        theme: "zivo",
      });
      writeJson(join(dir, "data.json"), {
        site: { name: "Zivo Devices", url },
      });
      return dryRunOfficialTheme(root, {
        expectedTheme: "zivo",
        contentLangs: ["en"],
        onlyPacks: ["site-settings"],
        isSamplePack: true,
      }).issues.map((item) => item.path);
    }
    const demo = "https://demo.zivocommerce.com";
    expect(check("examples/zivo", demo)).toEqual([]);
    expect(check("examples/zivo", "https://other.example")).toContain(
      "site.url",
    );
    expect(check("templates", demo)).toContain("site.name");
  });

  it("reports missing official-pack.json", () => {
    const root = makeThemeRoot();
    mkdirSync(join(root, "productData"));
    const result = dryRunOfficialTheme(root, {
      expectedTheme: "zivo",
      contentLangs: ["en"],
      onlyPacks: ["tags", "productData"],
    });
    expect(
      result.issues.some(
        (item) =>
          item.level === "error" &&
          item.pack === "productData" &&
          item.message.includes("official-pack.json"),
      ),
    ).toBe(true);
  });

  it("reports a wrong theme in the sidecar", () => {
    const root = makeThemeRoot();
    const result = dryRunOfficialTheme(root, {
      expectedTheme: "other-brand",
      contentLangs: ["en"],
      onlyPacks: ["tags"],
    });
    expect(
      result.issues.some(
        (item) =>
          item.level === "error" && item.message.includes("does not match"),
      ),
    ).toBe(true);
  });

  it("flags the same HTML restrictions in product and blog imports", () => {
    const root = makeThemeRoot();
    for (const pack of ["productData", "blogPosts"]) {
      const dir = join(root, pack, "demo");
      mkdirSync(dir, { recursive: true });
      writeJson(join(root, pack, "official-pack.json"), {
        schemaVersion: 1,
        pack,
        theme: "zivo",
      });
      const content = '<p style="color:red">Draft</p>';
      writeJson(
        join(dir, "data.json"),
        pack === "productData"
          ? {
              slug: "demo",
              name: { en: "Demo" },
              detailContent: { en: content },
            }
          : { slug: "demo", language: "en", content },
      );
    }
    const result = dryRunOfficialTheme(root, {
      expectedTheme: "zivo",
      contentLangs: ["en"],
      onlyPacks: ["productData", "blogPosts"],
    });
    expect(
      result.issues
        .filter(
          (i) =>
            i.level === "error" &&
            i.message.includes("Gen 3 HTML") &&
            i.message.includes("p[style]"),
        )
        .map((i) => i.pack)
        .sort(),
    ).toEqual(["blogPosts", "productData"]);
  });

  it("resolves gallery images for variants and details but still reports missing files", () => {
    const root = makeThemeRoot();
    const pack = join(root, "productData");
    const dir = join(pack, "ring");
    mkdirSync(join(dir, "img"), { recursive: true });
    writeFileSync(join(dir, "img", "ring.jpg"), "");
    writeJson(join(pack, "official-pack.json"), {
      schemaVersion: 1,
      pack: "productData",
      theme: "zivo",
    });
    writeJson(join(dir, "data.json"), {
      slug: "ring",
      name: { en: "Ring" },
      fulfillmentType: "PHYSICAL",
      variants: [{ sku: "RING", images: ["ring.jpg", "missing.jpg"] }],
      detailContent: { en: '<img src="ring.jpg"><img src="absent.png">' },
    });
    const result = dryRunOfficialTheme(root, {
      expectedTheme: "zivo",
      contentLangs: ["en"],
      onlyPacks: ["productData"],
    });
    expect(result.issues.map((issue) => issue.message)).toEqual([
      "missing image missing.jpg",
      "missing image absent.png",
    ]);
  });

  it("warns shipping SKU mismatches and duplicates", () => {
    const root = makeThemeRoot();
    const productDir = join(root, "productData", "sample-product");
    mkdirSync(productDir, { recursive: true });
    writeJson(join(root, "productData", "official-pack.json"), {
      schemaVersion: 1,
      pack: "productData",
      theme: "zivo",
    });
    writeJson(join(productDir, "data.json"), {
      slug: "sample-product",
      name: { en: "Sample Product" },
      variants: [{ sku: "SAMPLE-1" }, { sku: "SAMPLE-UNLISTED" }],
    });
    const shippingDir = join(root, "shipping-templates");
    mkdirSync(shippingDir);
    writeJson(join(shippingDir, "official-pack.json"), {
      schemaVersion: 1,
      pack: "shipping-templates",
      theme: "zivo",
    });
    writeJson(join(shippingDir, "data.json"), {
      templates: [
        { name: "Flat", skus: ["SAMPLE-1", "MISSING"] },
        { name: "Other", skus: ["SAMPLE-1"] },
      ],
    });

    const result = dryRunOfficialTheme(root, {
      expectedTheme: "zivo",
      contentLangs: ["en"],
      onlyPacks: ["tags", "productData", "shipping-templates"],
    });
    const warns = result.issues
      .filter((item) => item.level === "warn")
      .map((item) => item.message);
    expect(warns.some((msg) => msg.includes("unknown variant MISSING"))).toBe(
      true,
    );
    expect(warns.some((msg) => msg.includes("duplicate sku SAMPLE-1"))).toBe(
      true,
    );
    expect(
      warns.some((msg) => msg.includes("SAMPLE-UNLISTED is not listed")),
    ).toBe(true);
  });

  it("accepts a tags pack with en names", () => {
    const root = makeThemeRoot();
    const result = dryRunOfficialTheme(root, {
      expectedTheme: "zivo",
      contentLangs: ["en"],
      onlyPacks: ["tags"],
    });
    const errors = result.issues.filter((item) => item.level === "error");
    expect(errors).toEqual([]);
    expect(result.records).toBe(1);
  });

  it("errors when EXTERNAL products omit purchase links", () => {
    const root = makeThemeRoot();
    const productDir = join(root, "productData", "sample-product");
    mkdirSync(productDir, { recursive: true });
    writeJson(join(root, "productData", "official-pack.json"), {
      schemaVersion: 1,
      pack: "productData",
      theme: "zivo",
    });
    writeJson(join(productDir, "data.json"), {
      slug: "sample-product",
      name: { en: "Sample Product" },
      fulfillmentType: "EXTERNAL",
      variants: [{ sku: "SAMPLE-1" }],
    });
    const result = dryRunOfficialTheme(root, {
      expectedTheme: "zivo",
      contentLangs: ["en"],
      onlyPacks: ["tags", "productData"],
    });
    expect(
      result.issues.some(
        (item) =>
          item.level === "error" &&
          item.message.includes("EXTERNAL products need"),
      ),
    ).toBe(true);
  });

  it("warns when a brand names a category the pack does not contain", () => {
    const root = makeThemeRoot();
    const categories = join(root, "brandCategories");
    mkdirSync(categories);
    writeJson(join(categories, "official-pack.json"), {
      schemaVersion: 1,
      pack: "brandCategories",
      theme: "zivo",
    });
    writeJson(join(categories, "data.json"), [
      { name: { en: "Sample Category" } },
    ]);
    const brandDir = join(root, "brandsData", "sample-brand");
    mkdirSync(brandDir, { recursive: true });
    writeJson(join(root, "brandsData", "official-pack.json"), {
      schemaVersion: 1,
      pack: "brandsData",
      theme: "zivo",
    });
    writeJson(join(brandDir, "data.json"), {
      slug: "sample-brand",
      name: { en: "Sample Brand" },
      categoryNames: ["Missing Category"],
    });
    const result = dryRunOfficialTheme(root, {
      expectedTheme: "zivo",
      contentLangs: ["en"],
      onlyPacks: ["tags", "brandCategories", "brandsData"],
    });
    expect(
      result.issues.some(
        (item) =>
          item.level === "warn" &&
          item.pack === "brandsData" &&
          item.message.includes("Missing Category"),
      ),
    ).toBe(true);
  });

  it("warns when the menus pack folder is absent", () => {
    const root = makeThemeRoot();
    const result = dryRunOfficialTheme(root, {
      expectedTheme: "zivo",
      contentLangs: ["en"],
      onlyPacks: ["tags", "menus"],
    });
    expect(
      result.issues.some(
        (item) =>
          item.level === "warn" &&
          item.pack === "menus" &&
          item.message.includes("missing pack folder"),
      ),
    ).toBe(true);
    expect(result.issues.filter((item) => item.level === "error")).toEqual([]);
  });

  it("accepts a merged layout pack and rejects zivo-reel positions", () => {
    const root = makeThemeRoot();
    const layout = join(root, "layout");
    mkdirSync(join(layout, "img"), { recursive: true });
    writeJson(join(layout, "official-pack.json"), {
      schemaVersion: 1,
      pack: "layout",
      theme: "zivo",
    });
    writeJson(join(layout, "data.json"), [
      {
        slug: "feature-1",
        image: "feature.jpg",
        locale: "en",
        position: "BLOCK",
      },
      {
        slug: "hero",
        backgroundColor: "#f1eee8",
        locale: "en",
        position: "PAGE_HERO",
      },
    ]);
    writeFileSync(join(layout, "img", "feature.jpg"), "img");
    const ok = dryRunOfficialTheme(root, {
      expectedTheme: "zivo",
      contentLangs: ["en"],
      onlyPacks: ["layout"],
    });
    expect(ok.issues.filter((item) => item.level === "error")).toEqual([]);
    expect(ok.records).toBe(2);

    writeJson(join(layout, "data.json"), [
      {
        slug: "slide",
        image: "feature.jpg",
        locale: "en",
        position: "HOME",
      },
    ]);
    const bad = dryRunOfficialTheme(root, {
      expectedTheme: "zivo",
      contentLangs: ["en"],
      onlyPacks: ["layout"],
    });
    expect(
      bad.issues.some(
        (item) =>
          item.level === "error" &&
          item.pack === "layout" &&
          item.message.includes("BLOCK, PAGE_HERO, or CTA"),
      ),
    ).toBe(true);
  });

  it("treats nested sample theme roots as sample packs", () => {
    expect(isSamplePackRoot("/repo/samples/examples/zivo")).toBe(true);
    expect(isSamplePackRoot("/repo/samples/zivo")).toBe(true);
    expect(isSamplePackRoot("/repo/samples/examples/zivo/")).toBe(true);
    expect(isSamplePackRoot("/checkout/examples/zivo")).toBe(true);
    expect(isSamplePackRoot("/repo/websiteData/official/zivo")).toBe(false);
  });

  // samples/ lives in a separate repository and is absent from CI checkouts.
  const sampleRoot = resolveOfficialThemeRoot(process.cwd(), "zivo");
  it.skipIf(!sampleRoot)("accepts the bundled zivo sample packs", () => {
    const result = dryRunOfficialTheme(sampleRoot!, {
      expectedTheme: "zivo",
      contentLangs: ["en", "zh", "ja", "ko"],
    });
    expect(result.issues.filter((item) => item.level === "error")).toEqual([]);
    expect(result.packsChecked).toBeGreaterThan(0);
  });

  it("accepts a header menu pack", () => {
    const root = makeThemeRoot();
    const menus = join(root, "menus");
    mkdirSync(menus);
    writeJson(join(menus, "official-pack.json"), {
      schemaVersion: 1,
      pack: "menus",
      theme: "zivo",
    });
    writeJson(join(menus, "data.json"), {
      itemsByLanguage: {
        en: [
          {
            id: "home",
            label: "Home",
            imageKey: null,
            link: { type: "home" },
            children: [],
          },
        ],
      },
    });
    const result = dryRunOfficialTheme(root, {
      expectedTheme: "zivo",
      contentLangs: ["en"],
      onlyPacks: ["menus"],
    });
    expect(result.issues.filter((item) => item.level === "error")).toEqual([]);
    expect(result.records).toBe(1);
  });
});
